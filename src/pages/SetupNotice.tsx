export function SetupNotice() {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="card max-w-md p-6">
        <h1 className="text-2xl font-semibold">Connect Supabase</h1>
        <p className="mt-2 text-sm text-muted">
          Copy <code>.env.example</code> to <code>.env</code>, fill in <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>, then restart the app. See the README for the full steps.
        </p>
      </div>
    </div>
  )
}
