import { readResume } from '@/lib/resume/model';

const entry = (id: string, v: Record<string, string>, roles?: Record<string, string>[]) => ({
    id,
    v,
    ...(roles ? { roles: roles.map((role, at) => ({ id: `${id}-${at}`, v: role })) } : {}),
});

const POINTS = [
    'What you did, and what came of it, with a number if you have one',
    'A second result, such as time saved or people helped',
    'A project you led, and who it was for',
];

export const SAMPLE_RESUME = readResume({
    contact: {
        name: 'Your Name',
        headline: 'Your job title',
        email: 'you@example.com',
        phone: '+1 555 0100',
        location: 'City, Country',
    },
    links: [entry('l', { kind: 'LinkedIn', url: 'linkedin.com/in/you' })],
    on: [
        'summary',
        'work',
        'education',
        'projects',
        'certificates',
        'skills',
        'interests',
        'languages',
    ],
    texts: {
        summary:
            'Two or three sentences about what you do best, the kind of work you want next and the result you are proudest of. Keep it short, so it is read first.',
        interests: 'Hiking\nPhotography\nChess',
    },
    entries: {
        work: [
            entry('a', { org: 'Company name', place: 'City' }, [
                {
                    title: 'Your current role',
                    start: '2022-03',
                    now: 'yes',
                    points: POINTS.join('\n'),
                },
            ]),
            entry('b', { org: 'Earlier company', place: 'City' }, [
                {
                    title: 'Your earlier role',
                    start: '2018-09',
                    end: '2022-02',
                    points: POINTS.slice(0, 2).join('\n'),
                },
            ]),
        ],
        education: [
            entry('c', {
                title: 'Degree',
                sub: 'Field of study',
                org: 'University',
                place: 'City',
                start: '2014-09',
                end: '2018-06',
            }),
        ],
        projects: [
            entry('d', {
                title: 'Project name',
                sub: 'Your part in it',
                start: '2021-05',
                points: 'What it does and who uses it',
            }),
        ],
        certificates: [entry('e', { title: 'Certificate', sub: 'Issuer', start: '2023-04' })],
        skills: [
            entry('f', { title: 'Tools', list: 'First, Second, Third, Fourth' }),
            entry('g', { title: 'Methods', list: 'Planning, Research, Writing' }),
        ],
        languages: [
            entry('h', { title: 'English', level: 'Native or bilingual' }),
            entry('i', { title: 'Spanish', level: 'Intermediate (B1)' }),
        ],
    },
});
