export const API_EXAMPLE_LANGUAGES = [
    { value: 'curl', label: 'cURL' },
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'go', label: 'Go' },
    { value: 'python', label: 'Python' },
    { value: 'php', label: 'PHP' },
    { value: 'csharp', label: 'C#' },
    { value: 'ruby', label: 'Ruby' },
    { value: 'powershell', label: 'PowerShell' },
    { value: 'httpie', label: 'HTTPie' },
] as const;

export type ApiExampleLanguage = (typeof API_EXAMPLE_LANGUAGES)[number]['value'];

const shellQuote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
const singleQuote = (value: string) => `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
const powershellQuote = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** Keep the payload intact when a shell passes arguments through a legacy code page. */
const shellJson = (json: string) =>
    json.replace(/[^ -~]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** Show the endpoint's example payload and read credentials from the environment. */
export function apiRequestExample(language: ApiExampleLanguage, url: string, body: object): string {
    const json = JSON.stringify(body);
    const urlLiteral = JSON.stringify(url);
    const jsonLiteral = JSON.stringify(json);
    switch (language) {
        case 'curl':
            return [
                `curl --fail-with-body -X POST ${shellQuote(url)}`,
                '-H "Authorization: Bearer $DEVTOOLS_API_KEY"',
                '-H "Content-Type: application/json"',
                `--data-raw ${shellQuote(shellJson(json))}`,
            ].join(' \\\n  ');
        case 'javascript':
        case 'typescript':
            return `import { env } from "node:process";

const url${language === 'typescript' ? ': string' : ''} = ${urlLiteral};
const response = await fetch(url, {
  method: "POST",
  headers: {
    Authorization: "Bearer " + env.DEVTOOLS_API_KEY,
    "Content-Type": "application/json",
  },
  body: ${jsonLiteral},
});

const text = await response.text();
if (!response.ok) throw new Error(text);
console.log(text);`;
        case 'go':
            return `package main

import (
    "io"
    "log"
    "net/http"
    "os"
    "strings"
    "time"
)

func main() {
    req, err := http.NewRequest("POST", ${urlLiteral}, strings.NewReader(${jsonLiteral}))
    if err != nil {
        log.Fatal(err)
    }
    req.Header.Set("Authorization", "Bearer " + os.Getenv("DEVTOOLS_API_KEY"))
    req.Header.Set("Content-Type", "application/json")

    client := &http.Client{Timeout: 30 * time.Second}
    response, err := client.Do(req)
    if err != nil {
        log.Fatal(err)
    }
    defer response.Body.Close()
    if _, err := io.Copy(os.Stdout, response.Body); err != nil {
        log.Fatal(err)
    }
    if response.StatusCode >= 400 {
        log.Fatal(response.Status)
    }
}`;
        case 'python':
            return `import os
from urllib.request import Request, urlopen

request = Request(
    ${urlLiteral},
    data=${jsonLiteral}.encode("utf-8"),
    headers={
        "Authorization": "Bearer " + os.environ["DEVTOOLS_API_KEY"],
        "Content-Type": "application/json",
    },
    method="POST",
)
with urlopen(request, timeout=30) as response:
    print(response.read().decode("utf-8"))`;
        case 'php':
            return `<?php
$request = curl_init(${singleQuote(url)});
curl_setopt_array($request, [
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . getenv('DEVTOOLS_API_KEY'),
        'Content-Type: application/json',
    ],
    CURLOPT_POSTFIELDS => ${singleQuote(json)},
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
]);

$body = curl_exec($request);
if ($body === false) {
    throw new RuntimeException(curl_error($request));
}
echo $body;
exit(curl_getinfo($request, CURLINFO_HTTP_CODE) >= 400 ? 1 : 0);`;
        case 'csharp':
            return `using System;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;

using var client = new HttpClient();
using var request = new HttpRequestMessage(HttpMethod.Post, ${urlLiteral});
var key = Environment.GetEnvironmentVariable("DEVTOOLS_API_KEY");
request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
request.Content = new StringContent(${jsonLiteral}, Encoding.UTF8, "application/json");

using var response = await client.SendAsync(request);
Console.WriteLine(await response.Content.ReadAsStringAsync());
response.EnsureSuccessStatusCode();`;
        case 'ruby':
            return `require 'net/http'

uri = URI(${singleQuote(url)})
headers = {
  'Authorization' => 'Bearer ' + ENV.fetch('DEVTOOLS_API_KEY'),
  'Content-Type' => 'application/json',
}
response = Net::HTTP.post(uri, ${singleQuote(json)}, headers)
puts response.body
response.value`;
        case 'powershell':
            return `$headers = @{ Authorization = "Bearer $env:DEVTOOLS_API_KEY" }
$request = @{
    Uri = ${powershellQuote(url)}
    Method = 'POST'
    Headers = $headers
    ContentType = 'application/json; charset=utf-8'
    Body = ${powershellQuote(shellJson(json))}
}
Invoke-RestMethod @request`;
        case 'httpie':
            return [
                `http --check-status POST ${shellQuote(url)}`,
                '"Authorization:Bearer $DEVTOOLS_API_KEY"',
                '"Content-Type:application/json"',
                `--raw ${shellQuote(shellJson(json))}`,
            ].join(' \\\n  ');
    }
}
