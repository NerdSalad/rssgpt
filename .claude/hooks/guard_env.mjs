// PreToolUse hook: any change to a .env file (backend/.env holds every key) asks first.
// Edit/Write: the file path ends in .env. Bash/PowerShell: the command names a .env file and writes to it.
let raw = ''
process.stdin.on('data', (c) => (raw += c))
process.stdin.on('end', () => {
  let input
  try { input = JSON.parse(raw) } catch { process.exit(0) }
  const tool = input.tool_name || ''
  const ti = input.tool_input || {}
  const isEnv = (p) => /(^|[\\/])\.env(\.[\w-]+)?$/i.test(String(p || '')) && !/\.env\.example$/i.test(String(p))
  let hit = false
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) hit = isEnv(ti.file_path)
  else if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(ti.command || '')
    const namesEnv = /(^|[\s"'\\/=])\.env(\.(?!example)[\w-]+)?(?=$|[\s"';|&)])/i.test(cmd)
    const writes = /(>>?|\bsed\s+-i|\btee\b|Set-Content|Add-Content|Out-File|\bcp\b|\bmv\b|Copy-Item|Move-Item|Remove-Item|\brm\b|writeFile|open\([^)]*['"][wa])/i.test(cmd)
    hit = namesEnv && writes
  }
  if (!hit) process.exit(0)
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: 'This changes a .env file (backend/.env holds every API key). Check the change before allowing it.',
    },
  }))
})
