import { corsTool } from '@/tools/dev-net/cors';
import { dnsLookupTool } from '@/tools/dev-net/dns';
import { freeEmailTool, tempEmailTool } from '@/tools/dev-net/emails';
import { httpClientTool } from '@/tools/dev-net/http';
import { ipToolsTool } from '@/tools/dev-net/ip-tools';
import { stunTool, webhookTool, websocketTool } from '@/tools/dev-net/live';
import { sslTool, whoisTool } from '@/tools/dev-net/lookups';
import { feedTool, linkPreviewTool, robotsTool } from '@/tools/dev-net/pages';
import type { AnyTool } from '@/tools/index';

export const devNetTools = [
    httpClientTool,
    websocketTool,
    webhookTool,
    corsTool,
    dnsLookupTool,
    ipToolsTool,
    stunTool,
    feedTool,
    sslTool,
    whoisTool,
    linkPreviewTool,
    robotsTool,
    tempEmailTool,
    freeEmailTool,
] as unknown as AnyTool[];
