import { createClient } from 'npm:@supabase/supabase-js@2'

const secrets = Deno.env.get('SUPABASE_SECRET_KEYS')
const key = (secrets && JSON.parse(secrets).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const db = createClient(Deno.env.get('SUPABASE_URL')!, key)
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers })
const fail = (error: string, status = 400) => reply({ error }, status)
const later = (min: number) => new Date(Date.now() + min * 60_000).toISOString()
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  try {
    const body = await req.json()
    const { action } = body

    if (action === 'create' || action === 'cancel') {
      const { data } = await db.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ', '') ?? '')
      const user = data.user
      if (!user) return fail('Please log in again.', 401)
      if (action === 'cancel') {
        await db.from('scan_sessions').update({ status: 'cancelled' })
          .eq('id', body.id).eq('user_id', user.id).neq('status', 'done')
        return reply({})
      }
      const { data: lesson } = await db.from('lessons').select('id, subject_id')
        .eq('id', body.lessonId).eq('user_id', user.id).maybeSingle()
      if (!lesson) return fail('Lesson not found.', 404)
      const token = crypto.randomUUID() + crypto.randomUUID()
      const expires_at = later(10)
      const { data: row, error } = await db.from('scan_sessions').insert({
        user_id: user.id, subject_id: lesson.subject_id, lesson_id: lesson.id,
        token_hash: await hash(token), expires_at,
      }).select('id').single()
      if (error) throw error
      return reply({ id: row.id, token, expiresAt: expires_at })
    }

    // Phone actions: authorised by the QR token plus the first device that opened it.
    const { data: s } = await db.from('scan_sessions').select('*')
      .eq('token_hash', await hash(String(body.token))).maybeSingle()
    if (!s || ['done', 'cancelled'].includes(s.status) || Date.parse(s.expires_at) < Date.now())
      return fail('This code has expired. Generate a new one on your computer.', 410)
    const device = await hash(String(body.device))
    const update = async (v: Record<string, unknown>) => {
      const { error } = await db.from('scan_sessions').update(v).eq('id', s.id)
      if (error) throw error
    }

    if (action === 'open') {
      if (s.device_hash && s.device_hash !== device) return fail('This code is already in use on another phone.', 403)
      if (!s.device_hash) {
        // atomic claim: only one phone can win
        const { data: won } = await db.from('scan_sessions')
          .update({ device_hash: device, status: 'connected', expires_at: later(60) })
          .eq('id', s.id).is('device_hash', null).select('id')
        if (!won?.length) return fail('This code is already in use on another phone.', 403)
      }
      const { data: l } = await db.from('lessons').select('title, subjects(name)').eq('id', s.lesson_id).single()
      return reply({ lesson: l!.title, subject: (l as any).subjects.name })
    }
    if (s.device_hash !== device) return fail('Not authorised.', 403)
    const prefix = `${s.user_id}/${s.subject_id}/${s.lesson_id}/`

    if (action === 'sign') {
      const path = `${prefix}${crypto.randomUUID()}.jpg`
      const { data, error } = await db.storage.from('lesson-images').createSignedUploadUrl(path)
      if (error) throw error
      if (s.base_order === null) {
        const { data: last } = await db.from('lesson_images').select('display_order')
          .eq('lesson_id', s.lesson_id).order('display_order', { ascending: false }).limit(1)
        await update({ base_order: (last?.[0]?.display_order ?? -1) + 1 })
      }
      await update({ status: 'uploading', total: Math.min(Number(body.total) || 0, 500) })
      return reply({ path, url: data.signedUrl })
    }
    if (action === 'commit') {
      const path = String(body.path)
      const index = Number(body.index)
      if (!path.startsWith(prefix) || path.includes('..') || !Number.isInteger(index) || index < 0 || index >= 500)
        return fail('Invalid photo.')
      const missing = (await db.storage.from('lesson-images').createSignedUrl(path, 60)).error
      if (missing) return fail('The file did not arrive. Please retry.')
      const { error } = await db.from('lesson_images').upsert({
        user_id: s.user_id, subject_id: s.subject_id, lesson_id: s.lesson_id, storage_path: path,
        file_name: `Scan ${index + 1}.jpg`, category: body.category, display_order: s.base_order + index,
      }, { onConflict: 'storage_path', ignoreDuplicates: true })
      if (error) throw error
      const { count } = await db.from('lesson_images').select('id', { count: 'exact', head: true })
        .eq('lesson_id', s.lesson_id).gte('display_order', s.base_order)
      await update({ uploaded: count ?? 0 })
      return reply({})
    }
    if (action === 'finish') {
      await update({ status: 'done' })
      return reply({})
    }
    return fail('Unknown action.')
  } catch (e) {
    console.error(e)
    const code = (e as { code?: string }).code
    if (code === '42P01' || code === 'PGRST205') return fail('The scanner table is missing. Run 002_scanner.sql in the Supabase SQL Editor.', 500)
    if (code === '42501') return fail('Database permission missing. Run 002_scanner.sql again.', 500)
    return fail('Something went wrong. Please try again.', 500)
  }
})
