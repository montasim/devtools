const INTRO_MS = 1200;
const LONGEST_MS = 3500;

export const START_SCRIPT = `try{var r=document.documentElement;if(document.readyState==='loading'&&r.dataset.motion==='on'){r.dataset.starting=String(Math.round(performance.now()));setTimeout(function(){delete r.dataset.starting},${LONGEST_MS})}}catch(e){}`;

export const introLeft = (began: number, now: number) => Math.max(0, INTRO_MS - (now - began));

console.assert(introLeft(100, 300) === 1000, 'a fast page still lets the logo finish');
console.assert(introLeft(100, 2000) === 0, 'a slow page opens as soon as it is ready');

export function endIntro() {
    const root = document.documentElement;
    if (root.dataset.starting === undefined) return;
    const timer = setTimeout(
        () => {
            delete root.dataset.starting;
        },
        introLeft(Number(root.dataset.starting), performance.now()),
    );
    return () => clearTimeout(timer);
}
