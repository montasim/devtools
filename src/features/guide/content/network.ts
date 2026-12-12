import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

export const tools: Partial<Record<ToolId, Guide>> = {
    'email-reader': {
        intro: 'Open EML and Outlook MSG messages and download their attachments locally.',
        steps: [
            {
                title: 'Open a message',
                body: 'Select Import to choose an EML or MSG file from your computer or a URL. You can also drop files into the Message panel. Processing stays in the browser.',
            },
            {
                title: 'Read the content',
                body: 'Switch between Plain text, HTML and Headers to see the parts available in the message.',
            },
            {
                title: 'Download what you need',
                body: 'Use Download to save a local copy of the selected view. Attachments have their own Download buttons.',
            },
        ],
        settings: [
            { name: 'Plain text', about: 'Show the message’s text body.' },
            {
                name: 'HTML',
                about: 'Preview basic formatting in a sandbox without remote images, links or scripts.',
            },
            { name: 'Headers', about: 'Read the original message header fields.' },
        ],
        tips: [
            'Messages can be up to 20 MB. Some Outlook files contain embedded or RTF-only content without a text or HTML body.',
        ],
    },
    'email-headers': {
        intro: 'Trace a message through mail servers and inspect their recorded authentication results.',
        steps: [
            {
                title: 'Paste the original headers',
                body: 'Copy the headers from Show original, View source or Message details in your mail app. If you include the body, the analyzer skips it.',
            },
            {
                title: 'Read the delivery path',
                body: 'Received headers are shown from the oldest to the newest, with recorded times and delays.',
            },
            {
                title: 'Review authentication',
                body: 'Check the recorded SPF, DKIM, DMARC and ARC results. Copy, Download, Save and Share use the derived report.',
            },
        ],
        settings: [],
        tips: [
            'A negative delay can occur when server clocks disagree. Recorded authentication results are header claims. The tool performs no DNS queries or signature verification.',
        ],
    },
    har: {
        intro: 'Inspect the requests and timings in a browser network capture.',
        steps: [
            {
                title: 'Open a HAR file',
                body: 'Export a HAR from the browser’s Network panel, then select Import and choose a file or enter its URL. Captures are processed in the browser.',
            },
            {
                title: 'Find a request',
                body: 'Type a URL fragment, HTTP method or status in Filter requests. Select a row to see its full URL, start offset and duration.',
            },
            {
                title: 'Export timings',
                body: 'Copy, Download, Save and Share use a timing-only HAR. It keeps request order, standard methods, statuses and timing while replacing URLs and dropping headers, cookies, bodies and absolute timestamps.',
            },
        ],
        settings: [
            {
                name: 'Filter requests',
                about: 'Search method, status and URL. The timing bars show where each request falls in the full capture.',
            },
        ],
        tips: [
            'Files can be up to 5 MB with up to 20,000 requests. Saved captures reopen as read-only reports. For large captures, Save and Share keep a short summary. Download keeps the full timing-only HAR.',
        ],
    },
    'api-builder': {
        intro: 'Send HTTP requests to an API and read the answers, or time many requests across your own servers.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Request sends one request and shows the response. Load test sends many and times them.',
            },
            {
                title: 'Request: build it',
                body: 'Pick the method (GET, POST, PUT or DELETE in the switch; PATCH, HEAD and OPTIONS under More) and type the URL in the bar at the top, then add params, headers, a body or auth on the left as needed. Press Send or Enter.',
            },
            {
                title: 'Load test: set it up',
                body: 'Add the servers to test, pick how requests are spread, set how many and how many at a time, then Run.',
            },
            {
                title: 'Read the results',
                body: 'Request shows the response on the right, and the status, time and when it was sent in the status bar. History on the right lists this tab’s requests; select one to open it again. Variables on the right fill {{name}} in the URL, params, headers and body when you send; tick Secret to keep a value in this tab only. Load test shows the average, p50 and p95 times and how the requests were spread.',
            },
        ],
        settings: [
            {
                name: 'Send via (Request)',
                about: 'Server sends it from DevTools (no CORS, public addresses only). This browser reaches localhost and your network, if the API allows this site with CORS.',
            },
            {
                name: 'Routing (Load test)',
                about: 'Round robin, Weighted, Random or Fastest so far: which server gets each request.',
            },
            {
                name: 'Requests · At a time (Load test)',
                about: 'The total, 1 to 1,000, and how many run together, 1 to 20.',
            },
        ],
        tips: [
            'Tokens and passwords are never saved or shared with the result. History keeps only the method, address and status, and only in this tab.',
            'Plain variables are kept with your request settings in this browser. Secret variables are never saved, shared or put in the cURL copy, which keeps the {{name}} as written.',
            'Only load test servers you own or have permission to test.',
        ],
    },
    websocket: {
        intro: 'Connect to a WebSocket server from your browser, send messages and watch what comes back.',
        steps: [
            {
                title: 'Type the address',
                body: 'A ws:// or wss:// URL. The connection is made from your browser, so local servers work too.',
            },
            { title: 'Connect', body: 'Press Connect, or Enter in the URL field.' },
            {
                title: 'Send messages',
                body: 'Type in the box at the bottom and press Send, or Ctrl+Enter.',
            },
            {
                title: 'Read the log',
                body: 'Sent messages are on the right, received ones on the left, each with its time and size.',
            },
        ],
        settings: [],
        tips: [
            'JSON messages are shown indented; binary messages show only their size.',
            'The log keeps the last 500 entries.',
        ],
    },
    webhook: {
        intro: 'A private address that records every request sent to it, so you can see exactly what a webhook sends.',
        steps: [
            {
                title: 'Copy your address',
                body: 'Give it to the service that sends webhooks, or call it with curl. Any method works.',
            },
            {
                title: 'Wait for requests',
                body: 'New requests appear in the list within 2 seconds.',
            },
            {
                title: 'Open one',
                body: 'Pick a request to see its body, headers and query, one at a time.',
            },
        ],
        settings: [],
        tips: [
            'Requests are kept 24 hours, the last 100. Bodies show the first 64 KB.',
            'New address gives you a fresh inbox; the old address stops being shown here.',
        ],
    },
    cors: {
        intro: 'Check whether a page on your site would be allowed to read a response from an API.',
        steps: [
            {
                title: 'Type the API URL',
                body: 'The full address of the endpoint the page calls.',
            },
            {
                title: 'Say what the page asks for',
                body: 'The origin of the page, the method, any extra request headers and whether it sends credentials.',
            },
            {
                title: 'Check',
                body: 'The preflight and the request are sent with that Origin, as a browser would.',
            },
            {
                title: 'Read the verdict',
                body: 'Allowed or Blocked, each rule compared side by side, then the CORS headers as the server sent them.',
            },
        ],
        settings: [],
        tips: [],
    },
    'stun-turn': {
        intro: 'Check that a STUN server answers and what public address it sees, or that a TURN server relays with your credentials.',
        steps: [
            {
                title: 'Pick STUN or TURN',
                body: 'STUN tells you your public address. TURN checks that a relay is given for a username and credential.',
            },
            {
                title: 'Type the server',
                body: 'A stun: address, or a turn: or turns: address with its username and credential.',
            },
            { title: 'Check', body: 'The check runs WebRTC in your browser.' },
            {
                title: 'Read the result',
                body: 'Whether it answered, how fast, the addresses seen and the ICE candidates gathered.',
            },
        ],
        settings: [],
        tips: [
            'It shows what your network allows: a server that works elsewhere can fail here if UDP is blocked.',
            'The TURN credential stays in this tab: it is never saved or shared.',
        ],
    },
    share: {
        intro: 'Write or paste text and share it as a read-only link, with an expiry and an optional password.',
        steps: [
            {
                title: 'Write or paste',
                body: 'Type in the editor, or drop a file on it. Give it a title if you like.',
            },
            { title: 'Share it', body: 'Press Share in the task bar to make the link.' },
            {
                title: 'Follow your links',
                body: 'Links you make are listed beside the editor with how often they were opened. Use Search shared texts to find a link by its title or short address.',
            },
        ],
        settings: [
            {
                name: 'Format',
                about: 'How the text is shown on the link. Auto detects it; or pick Text, JSON, Markdown, YAML, XML, HTML, CSV, SQL, CSS or Code.',
            },
            {
                name: 'Link works for',
                about: '1 hour, 1 day, 7 days, 30 days or Always.',
            },
            {
                name: 'Require a password',
                about: 'In the Share dialog: only people with the password can open the link.',
            },
        ],
        tips: ['Stop a link from the list and it no longer opens.'],
    },
    'url-shortener': {
        intro: 'Turn a long web address into a short link, with a QR code and a click count.',
        steps: [
            {
                title: 'Paste the link',
                body: 'Paste the long address in the box, or paste it anywhere on the page. An address without http:// or https:// is taken as https. Under the box, the page’s title and site confirm where the link goes (pages on private networks aren’t read).',
            },
            {
                title: 'Choose how long it works',
                body: 'Pick a time in Works for, then press Shorten or Enter.',
            },
            {
                title: 'Use the short link',
                body: 'The short link is copied when it’s created. Use Copy link to copy it again, Open to visit it, or Stop to turn it off. The QR card downloads PNG by default. Use its arrow for SVG, documents or link data.',
            },
            {
                title: 'Follow your links',
                body: 'Your links is a table of each short link, where it goes, its clicks and time left. Switch between Live and Ended, search by address, page title or code, and select a link to see it above with its QR code and its clicks over the last 7 days.',
            },
        ],
        settings: [
            {
                name: 'Works for',
                about: '1 day, 7 days, 30 days (the default) or Never. After that the link stops opening.',
            },
        ],
        tips: [
            'Only http and https links can be shortened, without a user name or password in them, and up to 2,000 characters.',
            'A link that ended can be made again with Shorten again.',
        ],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = {
    'ws-test': {
        intro: 'Connect to a WebSocket server from your browser, send messages and watch what comes back.',
        steps: [
            {
                target: 'ws-url',
                title: 'The address',
                body: 'Type a ws:// or wss:// URL. The connection is made from your browser, so local servers work too.',
            },
            {
                target: 'ws-connect',
                title: 'Connect',
                body: 'Press Connect, or Enter in the URL field. The dot beside the address shows whether you are connected; Disconnect closes it.',
            },
            {
                target: 'ws-send',
                title: 'Send a message',
                body: 'Once connected, the message box appears at the bottom. Type a message and press Send, or Ctrl+Enter.',
            },
            {
                target: 'ws-log',
                title: 'The log',
                body: 'Sent messages are on the right, received ones on the left, each with its time and size. Connects and disconnects show in between, with the close code.',
            },
        ],
        settings: [],
        tips: [
            'JSON messages are shown indented; binary messages show only their size.',
            'The log keeps the last 500 entries. The bin icon clears it.',
            'Close code 1006 means the connection was refused or dropped without a close frame.',
        ],
    },
    'webhook-inbox': {
        intro: 'A private address that records every request sent to it, so you can see exactly what a webhook sends.',
        steps: [
            {
                target: 'webhook-address',
                title: 'Your address',
                body: 'Copy it and give it to the service that sends webhooks, or call it with curl. Any method works. It stays the same on your next visit.',
            },
            {
                target: 'webhook-test',
                title: 'Try it',
                body: 'Send a test posts a small JSON request to your address, so you can see how one looks.',
            },
            {
                target: 'webhook-requests',
                title: 'Requests as they arrive',
                body: 'New requests appear here within 2 seconds, newest first. Clear deletes them all.',
            },
            {
                target: 'webhook-request',
                title: 'Read a request',
                body: 'The method, path, time, sender and size, then its body, headers or query. Copy as cURL repeats it from a terminal.',
            },
        ],
        settings: [],
        tips: [
            'Requests are kept 24 hours, the last 100. Bodies show the first 64 KB.',
            'Anyone with the address can send to it. New address gives you a fresh inbox.',
        ],
    },
    'cors-check': {
        intro: 'Check whether a page on your site would be allowed to read a response from an API.',
        steps: [
            {
                target: 'cors-url',
                title: 'The API URL',
                body: 'The full address of the endpoint the page calls.',
            },
            {
                target: 'cors-origin',
                title: 'The page’s origin',
                body: 'Where the calling page lives, like https://app.example.com. Empty uses this site.',
            },
            {
                target: 'cors-method',
                title: 'Method and headers',
                body: 'The method the page uses, and any extra request headers it sends, separated by commas.',
            },
            {
                target: 'cors-credentials',
                title: 'With credentials',
                body: 'Tick it if the page sends cookies or auth (credentials: include). The server must then name the origin, not *.',
            },
            {
                target: 'cors-check',
                title: 'Check',
                body: 'Sends the OPTIONS preflight and the request with that Origin, as a browser would.',
            },
            {
                target: 'cors-result',
                title: 'The verdict',
                body: 'Allowed or Blocked, then what the page asks against what the server allows, rule by rule, and the CORS headers as sent.',
            },
        ],
        settings: [
            {
                name: 'Origin',
                about: 'The origin of the page that makes the call. Empty uses this site’s origin.',
            },
            {
                name: 'Method',
                about: 'GET, POST, PUT, PATCH, DELETE or HEAD: the method the preflight asks about.',
            },
            {
                name: 'Request headers',
                about: 'Extra headers the page sends, separated by commas, like Authorization, X-Id. They are asked for in the preflight.',
            },
            {
                name: 'With credentials',
                about: 'The page sends cookies or auth. The server must then allow credentials and name the origin.',
            },
        ],
        tips: [
            'The check is sent from DevTools, so private and local addresses are refused.',
            'After the preflight only a GET (or HEAD) is sent, so the check doesn’t change anything on the server.',
        ],
    },
    'stun-check': {
        intro: 'Check that a STUN server answers, how fast, and what public address it sees for you.',
        steps: [
            {
                target: 'stun-url',
                title: 'The server',
                body: 'Type a stun: address, like stun:stun.l.google.com:19302.',
            },
            {
                target: 'stun-check',
                title: 'Check it',
                body: 'Press Check, or Enter in the field.',
            },
            {
                target: 'stun-all',
                title: 'Or check the well-known ones',
                body: 'Checks every public server in the list at once, and lists them: the ones that answered on top, fastest first.',
            },
            {
                target: 'stun-result',
                title: 'The result',
                body: 'Whether it answered, in how many ms, your public address, and the ICE candidates gathered. With many servers, pick one to see its details.',
            },
        ],
        settings: [],
        tips: [
            'It runs WebRTC in your browser, so it shows what your network allows: if none answer, UDP may be blocked here.',
        ],
    },
    'turn-check': {
        intro: 'Check that a TURN server gives you a relay with your username and credential.',
        steps: [
            {
                target: 'turn-url',
                title: 'The server',
                body: 'Type a turn: or turns: address, like turn:turn.example.com:3478.',
            },
            {
                target: 'turn-username',
                title: 'Username',
                body: 'After you enter a valid TURN address, enter the username the server expects.',
            },
            {
                target: 'turn-credential',
                title: 'Credential',
                body: 'The password or token for that username. It stays in this tab: it is never saved or shared.',
            },
            {
                target: 'turn-check',
                title: 'Check it',
                body: 'Once Username and Credential are filled in, select Check. It runs WebRTC in your browser.',
            },
            {
                target: 'turn-result',
                title: 'How far it got',
                body: 'Relay allocated or not, then each step: a local address, your public address, the relay. The first step that failed tells you where it stopped.',
            },
        ],
        settings: [],
        tips: [
            'No relay usually means wrong credentials, a blocked port, or the server is down.',
            'Save and Share keep the server and the result, never the credential.',
        ],
    },
    'text-share': {
        intro: 'Write or paste text and share it as a read-only link, with an expiry and an optional password.',
        steps: [
            {
                target: 'share-title',
                title: 'Title and text',
                body: 'Give it a title (the link’s title, its name in My library and the file name), then write or paste below, or drop a text file on it. Preview shows it as the link will.',
            },
            {
                target: 'share-format',
                title: 'Format',
                body: 'How the text is shown on the link. Auto detects it; pick another if it guessed wrong.',
            },
            {
                target: 'share-action',
                title: 'Share it',
                body: 'In Share as a link, choose how long the link works and whether it needs a password, then select Create link. The link is copied for you.',
            },
            {
                target: 'share-links',
                title: 'Your recent links',
                body: 'See how often each link was opened and how long it has left. Stop one and it no longer opens. All in Library lists every link.',
            },
        ],
        settings: [
            {
                name: 'Write and Preview',
                about: 'Switch between editing the text and seeing it formatted, as the link shows it.',
            },
            {
                name: 'Format',
                about: 'Auto, Text, JSON, Markdown, YAML, XML, HTML, CSV, SQL, CSS or Code: how the shared page shows the text.',
            },
            {
                name: 'Link expires',
                about: 'In the Share dialog: 1 hour, 1 day, 7 days, 30 days or Never.',
            },
            {
                name: 'Password',
                about: 'The link opens only with the password you choose. It is never saved here.',
            },
        ],
        tips: ['Anyone with the link can read it until it expires, unless it has a password.'],
    },
};
