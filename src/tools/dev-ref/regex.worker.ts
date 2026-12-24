import { runRegexJob, type RegexJob } from '@/tools/dev-ref/regex-match';

addEventListener('message', (event: MessageEvent<RegexJob>) =>
    postMessage(runRegexJob(event.data)),
);
postMessage('ready');
