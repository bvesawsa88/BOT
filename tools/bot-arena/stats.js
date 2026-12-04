const fs=require('fs');const L=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
let w=0,l=0,u=0,err=0,stalls=0,pairs={ww:0,wl:0,ll:0},bySeed={};
for(const r of L){if(r.error){err++;continue}stalls+=r.stalls||0;if(r.xWin===1)w++;else if(r.xWin===0)l++;else u++;
(bySeed[r.seed]=bySeed[r.seed]||[]).push(r.xWin)}
const n=w+l;const p=w/n;const se=Math.sqrt(0.25/n);const z=(p-0.5)/se;
// sign test on decided seed pairs
let pw=0,pl=0;for(const k in bySeed){const a=bySeed[k];if(a.length<2)continue;const s=(a[0]||0)+(a[1]||0);if(a[0]==null||a[1]==null)continue;if(s===2)pw++;else if(s===0)pl++;}
const deck={};for(const r of L){if(r.xWin==null)continue;const d=r.xSide==='A'?r.dA:r.dB;deck[d]=deck[d]||[0,0];deck[d][0]+=r.xWin;deck[d][1]++}
console.log(`games=${L.length} X wins=${w} losses=${l} unfinished=${u} errors=${err} stalls=${stalls}`);
console.log(`X winrate=${(100*p).toFixed(1)}%  z=${z.toFixed(2)}  | seed pairs: X won both=${pw}, lost both=${pl}`);
console.log('by X deck:',Object.entries(deck).map(([d,[a,b]])=>d+':'+a+'/'+b).join(' '));
