// End-to-end check of auth, CRUD, privacy (RLS + Storage policies) and cleanup.
// Usage: npm run test:security   (reads .env; turn "Confirm email" OFF in Supabase while testing)
// It creates two throwaway users; delete them afterwards under Authentication → Users.
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  ok ? passed++ : failed++
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : ` ${detail}`}`)
}
const client = () => createClient(url, key, { auth: { persistSession: false } })
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWmjdQAAAABJRU5ErkJggg==', 'base64')
const file = () => new Blob([png], { type: 'image/png' })

async function signUp(label) {
  const db = client()
  const email = `${label}-${Date.now()}@example.com`
  const password = 'Test-password-123'
  const { data, error } = await db.auth.signUp({ email, password })
  if (error || !data.session) throw new Error(`Sign up failed (is "Confirm email" off?) ${error?.message ?? ''}`)
  return { db, email, password, id: data.user.id }
}

const alice = await signUp('alice')
const bob = await signUp('bob')
const a = alice.db
const b = bob.db
const bucket = (db) => db.storage.from('lesson-images')

console.log('\nAuthentication')
check('registration', true)
const again = client()
check('login from a second device', !(await again.auth.signInWithPassword(alice)).error)
check('wrong password rejected', !!(await client().auth.signInWithPassword({ email: alice.email, password: 'nope-nope' })).error)
check('profile row created', (await a.from('profiles').select()).data?.length === 1)

console.log('\nCreate, edit, upload')
const subject = (await a.from('subjects').insert({ name: 'Biology' }).select().single()).data
check('create subject', !!subject)
check('edit subject', (await a.from('subjects').update({ name: 'Bio', color: 'teal' }).eq('id', subject.id).select().single()).data?.name === 'Bio')
const lesson = (await a.from('lessons').insert({ subject_id: subject.id, title: 'Cells' }).select().single()).data
check('create lesson', !!lesson)
check('edit lesson', !(await a.from('lessons').update({ title: 'The cell' }).eq('id', lesson.id).select().single()).error)
const folder = `${alice.id}/${subject.id}/${lesson.id}`
const paths = [`${folder}/1.png`, `${folder}/2.png`]
const images = []
for (const [i, path] of paths.entries()) {
  const up = await bucket(a).upload(path, file())
  const row = await a.from('lesson_images')
    .insert({ lesson_id: lesson.id, subject_id: subject.id, storage_path: path, file_name: `${i}.png`, display_order: i })
    .select().single()
  check(`upload photo ${i + 1}`, !up.error && !row.error, up.error?.message ?? row.error?.message)
  images.push(row.data)
}
await a.rpc('reorder_lesson_images', { p_lesson_id: lesson.id, p_ids: [images[1].id, images[0].id] })
const order = (await a.from('lesson_images').select('id').order('display_order')).data
check('reorder photos', order?.[0].id === images[1].id)
check('photo readable from second device', !(await bucket(again).download(paths[0])).error)

console.log('\nAnother user is locked out')
for (const table of ['subjects', 'lessons', 'lesson_images', 'profiles']) {
  const rows = (await b.from(table).select()).data ?? []
  check(`cannot read others' ${table}`, rows.every((r) => (r.user_id ?? r.id) === bob.id))
}
check('cannot edit subject', !(await b.from('subjects').update({ name: 'x' }).eq('id', subject.id).select()).data?.length)
check('cannot delete subject', !(await b.from('subjects').delete().eq('id', subject.id).select()).data?.length)
check('cannot delete lesson', !(await b.from('lessons').delete().eq('id', lesson.id).select()).data?.length)
check('cannot add lesson to subject', !!(await b.from('lessons').insert({ subject_id: subject.id, title: 'x' })).error)
check('cannot create data as someone else', !!(await b.from('subjects').insert({ name: 'x', user_id: alice.id })).error)
await b.rpc('reorder_lesson_images', { p_lesson_id: lesson.id, p_ids: [images[0].id, images[1].id] })
check('cannot reorder photos', (await a.from('lesson_images').select('id').order('display_order')).data[0].id === images[1].id)
check('cannot download photo', !!(await bucket(b).download(paths[0])).error)
check('cannot get a signed link', !!(await bucket(b).createSignedUrl(paths[0], 60)).error)
check('cannot list folder', !(await bucket(b).list(folder)).data?.length)
check('cannot upload into folder', !!(await bucket(b).upload(`${folder}/evil.png`, file())).error)
await bucket(b).remove(paths)
check('cannot delete photo', !(await bucket(a).download(paths[0])).error)
check('anonymous cannot read subjects', !(await client().from('subjects').select()).data?.length)
check('anonymous cannot download photo', !!(await bucket(client()).download(paths[0])).error)

console.log('\nFile validation')
check('rejects non-image type', !!(await bucket(a).upload(`${folder}/x.txt`, new Blob(['hi'], { type: 'text/plain' }))).error)
check('rejects file over 10 MB', !!(await bucket(a).upload(`${folder}/big.png`, new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], { type: 'image/png' }))).error)

console.log('\nDeleting')
const clean = async () => {
  const queue = (await a.from('storage_cleanup').select()).data ?? []
  if (!queue.length) return 0
  await bucket(a).remove(queue.map((q) => q.storage_path))
  await a.from('storage_cleanup').delete().in('id', queue.map((q) => q.id))
  return queue.length
}
await a.from('lesson_images').delete().eq('id', images[0].id)
check('delete one photo', (await clean()) === 1 && !!(await bucket(a).download(paths[0])).error)
await a.from('subjects').delete().eq('id', subject.id)
check('deleting subject removes lessons', !(await a.from('lessons').select()).data.length)
check('…and photo records', !(await a.from('lesson_images').select()).data.length)
check('…and queues the files', (await clean()) === 1)
check('…which are gone from storage', !(await bucket(a).list(folder)).data?.length)
const s2 = (await a.from('subjects').insert({ name: 'Temp' }).select().single()).data
const l2 = (await a.from('lessons').insert({ subject_id: s2.id, title: 'Temp' }).select().single()).data
check('delete lesson', (await a.from('lessons').delete().eq('id', l2.id).select()).data?.length === 1)
check('log out', !(await a.auth.signOut()).error && !(await a.from('subjects').select()).data?.length)

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
