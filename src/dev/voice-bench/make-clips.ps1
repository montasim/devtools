# Dev only: speaks sentences.json with the Windows voices into public/clips (16 kHz mono WAV)
Add-Type -AssemblyName System.Speech
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sentences = Get-Content "$dir\sentences.json" -Raw | ConvertFrom-Json
$voices = @('Microsoft David Desktop', 'Microsoft Zira Desktop')
$rates = @(0, 2, -1)
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
for ($i = 0; $i -lt $sentences.Count; $i++) {
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $s.SelectVoice($voices[$i % 2])
    $s.Rate = $rates[$i % 3]
    $s.SetOutputToWaveFile("$dir\public\clips\$i.wav", $fmt)
    $s.Speak($sentences[$i])
    $s.Dispose()
}
