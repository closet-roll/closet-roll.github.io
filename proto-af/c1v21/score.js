// 採点の部品。画面側は SCORE.run() の返り値だけを見るので、この1ファイルを差し替えれば採点が変わる。
// 入力  items: 5品の配列（上から トップス・ボトムス・シューズ・バッグ・小物）
//        1品 = {slot, brand, name, price, tier(0N〜4UR), color(0〜9), style, gender}   ※品のステータスを足す時もここに増やす
// 出力  { total:0〜100, grade:'S'|'A'|'B'|'C'|'D', parts:[{label,v:0〜100}],
//         links:[{a,b}] 効いている2品の番号, weak:足を引く品の番号|null, mood:'low'|'mid'|'high', lines:[1枚目の行[],2枚目の行[]] }
const SCORE={
 version:'仮の採点 1',
 SLOT:['トップス','ボトムス','シューズ','バッグ','小物'],
 grades:[[90,'S'],[72,'A'],[58,'B'],[42,'C'],[0,'D']],
 run(items){
  const near=(a,b)=>a===b||(a<3&&b<3)||(a>2&&a<5&&b>2&&b<5),vivid=c=>c>4,pairs=[[0,1],[1,2],[2,3],[3,4],[0,3]];
  const col=pairs.filter(([a,b])=>near(items[a].color,items[b].color)),sty={};items.forEach(i=>sty[i.style]=(sty[i.style]||0)+1);
  const top=Math.max(...Object.values(sty)),lo=Math.min(...items.map(i=>i.tier)),hi=Math.max(...items.map(i=>i.tier)),loud=items.filter(i=>vivid(i.color)).length;
  const parts=[{label:'色',v:Math.min(100,30+col.length*15-Math.max(0,loud-1)*14)},{label:'系統',v:top*20},{label:'格',v:Math.min(100,34+items.reduce((s,i)=>s+i.tier,0)*7)},{label:'主役',v:hi>=3?96:hi==2?82:loud==1?74:52}];
  const total=Math.max(5,Math.min(100,Math.round(parts[0].v*.34+parts[1].v*.24+parts[2].v*.2+parts[3].v*.22)));
  const grade=this.grades.find(g=>total>=g[0])[1],mood=total>=72?'high':total>=55?'mid':'low';
  const links=mood=='low'?[]:col.filter(([a,b])=>Math.abs(a-b)==1&&a>0&&b<4).concat(col).filter((p,i,l)=>l.findIndex(q=>q[0]==p[0]&&q[1]==p[1])==i).slice(0,2).map(([a,b])=>({a,b}));
  let weak=null;if(mood=='low'){let w=99;items.forEach((i,k)=>{const s=i.tier*2+pairs.filter(p=>p.includes(k)&&near(items[p[0]].color,items[p[1]].color)).length*1.5;if(s<w){w=s;weak=k}})}
  const pk=(l,s)=>l[(total*7+items[0].price+s)%l.length],S=this.SLOT;
  const open={high:['いいわよ、今日のあんた。冴えてるわね。','やるじゃない。文句を探すのに苦労したわよ。','これよ、私が見たかったのは。'],mid:['うん、悪くないわ。','悪くないわよ。あと一歩で、もっと良くなるわ。','成立してるわよ。'],low:['……品そのものの力が、まだ足りてないわ。','品物は悪くないのよ。合わせ方が雑なの。','物足りないわね。']}[mood];
  const why=links.length?[S[links[0].a]+'×'+S[links[0].b]+pk(['が効いてるわ。','の並びがいいの。','で決まったわね。'],2),pk(items[links[0].a].color===items[links[0].b].color?['同じ色でも、表情が違う。','色を揃えたの、正解よ。','同じ色が、縦に一本通ってる。']:['色がさりげなくつながっている。','似た色を、少しだけずらしてる。','近い色どうしで、静かにまとまってる。'],3)]:mood=='low'?['直すなら、'+S[weak]+'ね。',pk(['そこだけ、つながっていないの。','そこを替えるだけで変わるわ。','一つだけ、浮いてるのよ。'],2)]:pk([['筋は通ってるのよ。','決め手が一つあれば、化けるわ。'],['どれも主張してるわね。','一つ、静かな品に替えてみて。']],2);
  return{total,grade,parts,links,weak,mood,lines:[[pk(open,1)],why]}}
};
