import { DevNetHttp } from '@/components/page-types/dev-net-http';
import { DevNetLookup } from '@/components/page-types/dev-net-lookup';
import { DevNetSocket } from '@/components/page-types/dev-net-socket';
import { DEV_NET_TOOLS } from '@/components/page-types/dev-net-tools';
import { DevNetWebhook } from '@/components/page-types/dev-net-webhook';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DevNetworkPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'http-client';
    const setup = DEV_NET_TOOLS[id];
    if (setup) return <DevNetLookup key={id} id={id} setup={setup} {...props} />;
    if (id === 'websocket-tester') return <DevNetSocket {...props} />;
    if (id === 'webhook-inbox') return <DevNetWebhook {...props} />;
    return <DevNetHttp {...props} />;
}
