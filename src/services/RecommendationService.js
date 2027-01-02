(function(g){
  /* 자동 추천 우선순위: 고정 프리셋 → 정석 2인 코어 → 반주·궁합 코어 → 서포터 배분.
     마지막에는 파티 사이의 세 번째 멤버를 교환해 강화 효과를 포함한 강도의 제곱 합을 높인다.
     그다음 서브 딜러를 파티끼리 바꾸거나 남는 서브 딜러로 바꿔, 예상 피해(partyDamage) × 사용감의 합을 높인다(1.6.5).
       정석 파트너 둘이 같은 서브를 원할 때(카를로타·금희 → 절지) 강도가 높은 쪽이 먼저 가져가 다른 쪽이 약한 서브만 남는 것을 막는다.
     궁합(pairMul): 교환 단계도 강도 × (1 + 0.4 × 바꾸는 자리 공명자와 메인 딜러의 궁합) × (빼앗은 정석 파트너면 0.6)로 비교한다.
       바꾸는 자리만 보는 이유: 파티 전체 궁합을 곱하면 궁합 좋은 파티가 비교에서 과하게 무거워져 상관없는 서포터까지 옮겨 간다.
       빼앗음 = 다른 파티의 메인 딜러에게 궁합 1인데, 그 파티에는 그 공명자가 없다(배치 횟수가 남아 양쪽에 다 있으면 감점 없음).
       예전에는 교환 단계가 궁합을 보지 않아 정석 파트너(양양·현령 → 치사)가 강도만 조금 높은 다른 서브로 바뀌었다.
     겹치는 정석 서브(1.6.15): 마지막으로, 두 메인 딜러의 정석 서브가 같으면(카를로타 · 금희 → 절지) 그 서브로 피해가 더 많이 오르는(boost) 쪽에 넘긴다.
       강도로만 비교하면 본인 피해가 큰 쪽이 늘 가져가서 체감과 어긋났다. 총점이 조금 내려가도 넘긴다(사용자 결정). 그 두 파티 밖은 바꾸지 않는다.
     사용감(ease): 메인이 아닌 딜러가 게임 태그 「빠른 협주」(quick)가 아니면 × easeMul. 강도·점수에는 넣지 않고 추천에만 쓴다. */
  class RecommendationService{
    constructor({state,chars,charMap,cycle,charDb,characters,teams,vigorOf,bestBuffs}){
      this.state=state;this.chars=chars;this.charMap=charMap;this.cycle=cycle;this.db=charDb;this.characters=characters;this.teams=teams;this.vigorOf=vigorOf;this.bestBuffs=bestBuffs;
      this.presets=charDb.presets();this.minPoints=charDb.minPoints();this.easeMul=.9;this.boosts={};
    }
    // 사용감: 메인이 아닌 딜러 중 「빠른 협주」가 아닌 공명자마다 × easeMul (오래 필드에 있어야 하는 서브는 교대가 번거롭다)
    ease(ids){const map=this.charMap(),main=this.teams.mainDps({slots:ids.slice()});
      return ids.filter(id=>id&&id!==main&&map[id]&&map[id].role!=="support"&&!(this.db.quick&&this.db.quick(id))).reduce(v=>v*this.easeMul,1)}
    // 서브 id가 들어오면 메인 딜러가 주는 피해가 얼마나 오르는지 (0.5 = +50%). 추천 한 번 동안만 저장해 둔다
    boost(main,id){const key=main+"|"+id;if(this.boosts[key]!=null)return this.boosts[key];
      const buffed=ids=>{const result=this.teams.teamCalc({slots:[ids[0],ids[1]||null,null],buff:null}),amp=ids.filter(x=>x!==main).reduce((sum,x)=>sum+this.characters.amp(x),0);return (1+(result.gain[main]||0))*(1+amp/100)};
      return this.boosts[key]=buffed([main,id])/buffed([main])-1}
    affinity(main,ids){return ids.filter(id=>id!==main).reduce((sum,id)=>sum+(this.db.pairW(main,id)||this.db.pairW(id,main)*.5),0)}
    // 추천용 궁합 배율 — 파티 ids의 slot번 자리 공명자 기준. others = 같이 추천되는 다른 파티들(ids 제외)
    pairMul(ids,slot,others){const main=this.teams.mainDps({slots:ids.slice()}),id=ids[slot];if(!main||!id||id===main)return 1;
      const steal=!(this.db.pairW(main,id)>=1)&&others.some(team=>{const other=this.teams.mainDps({slots:team.slice()});return other&&other!==main&&this.db.pairW(other,id)>=1&&!team.includes(id)});
      return (1+.4*this.affinity(main,[id]))*(steal?.6:1)}
    recommend(){this.boosts={};const state=this.state(),chars=this.chars(),map=this.charMap(),own=chars.filter(c=>state.owned[c.id]).map(c=>c.id),key=id=>id.startsWith("rover_")?"rover":id,left={};
      own.forEach(id=>{const k=key(id);left[k]=k==="rover"?1:Math.max(left[k]||0,this.vigorOf(id))});
      const can=id=>left[key(id)]>0,use=id=>{left[key(id)]--},okIds=ids=>new Set(ids.map(key)).size===ids.length,val=ids=>this.teams.teamCalc({slots:ids.slice(),buff:null}).base;
      const role=id=>map[id].role,isSupport=id=>role(id)==="support",pairWeight=(a,b)=>this.db.pairW(a,b)||this.db.pairW(b,a)||0,done=[],cores=[];
      this.presets.forEach(ids=>{if(ids.every(id=>map[id]&&state.owned[id]&&can(id))&&okIds(ids)){ids.forEach(use);done.push(ids.slice())}});
      const mains=own.filter(id=>role(id)==="dps"),pairs=[];
      mains.forEach(main=>Object.entries(this.db.pairs(main)).forEach(([id,weight])=>{if(weight>=1&&state.owned[id]&&map[id]&&!isSupport(id)&&key(id)!==key(main))pairs.push({ids:[main,id],v:val([main,id])})}));
      pairs.sort((a,b)=>b.v-a.v).forEach(pair=>{if(pair.ids.every(can)){pair.ids.forEach(use);cores.push(pair.ids)}});
      const synergizes=(main,id)=>pairWeight(main,id)>0||this.teams.outroGain(id,main,[main,id])>=.05||this.teams.outroGain(main,id,[main,id])>=.05;
      mains.filter(can).sort((a,b)=>this.characters.damage(b)-this.characters.damage(a)).forEach(main=>{if(!can(main))return;
        const options=own.filter(id=>id!==main&&can(id)&&!isSupport(id)&&key(id)!==key(main)&&(role(id)!=="dps"||pairWeight(main,id)>0)&&synergizes(main,id))
          .map(id=>({id,score:val([main,id])*(1+.4*pairWeight(main,id))})).sort((a,b)=>b.score-a.score);
        if(options.length){use(main);use(options[0].id);cores.push([main,options[0].id])}});
      cores.sort((a,b)=>val(b)-val(a)).forEach(core=>{const supports=own.filter(id=>isSupport(id)&&can(id));if(!supports.length)return;
        const main=this.teams.mainDps({slots:core}),fav=supports.filter(id=>pairWeight(main,id)>0).sort((a,b)=>pairWeight(main,b)-pairWeight(main,a)||val([...core,b])-val([...core,a])),best=list=>list.sort((a,b)=>val([...core,b])-val([...core,a]))[0];
        const support=fav[0]||best(supports.filter(id=>map[id].rar===5))||best(supports);if(support){use(support);core.push(support)}});
      cores.filter(core=>core.length<3).forEach(core=>{const option=own.filter(id=>can(id)&&!core.map(key).includes(key(id))&&role(id)!=="dps").sort((a,b)=>val([...core,b])-val([...core,a]))[0];if(option){use(option);core.push(option)}});
      mains.filter(can).sort((a,b)=>this.characters.damage(b)-this.characters.damage(a)).forEach(main=>{if(!can(main))return;
        const support=own.filter(id=>isSupport(id)&&can(id)).sort((a,b)=>val([main,b])-val([main,a]))[0];if(!support)return;
        const option=own.filter(id=>can(id)&&id!==main&&id!==support&&key(id)!==key(main)&&role(id)!=="dps"&&!isSupport(id)&&synergizes(main,id)).sort((a,b)=>val([main,support,b])-val([main,support,a]))[0];
        if(!option)return;const ids=[main,option,support];if(okIds(ids)){ids.forEach(use);cores.push(ids)}});
      const teamValue=ids=>{const team={slots:ids.slice(),buff:null};return Math.max(this.teams.teamCalc(team).base,...(this.cycle().buffs||[]).map(buff=>this.teams.teamCalc({...team,buff:buff.id}).total))},
        // others: 이 파티와 함께 놓일 다른 파티들 (교환을 따져 볼 때는 바뀐 뒤의 파티 목록)
        pickValue=(ids,slot,others)=>teamValue(ids)*this.pairMul(ids,slot,others),othersOf=(list,...skip)=>list.filter((team,k)=>!skip.includes(k));
      const all=done.concat(cores).filter(ids=>ids.length===3),fixed=new Set(done),third=ids=>ids.findIndex(isSupport)>=0?ids.findIndex(isSupport):2,square=value=>value*value;
      for(let iteration=0,improved=true;improved&&iteration<4;iteration++){improved=false;
        for(let i=0;i<all.length;i++){if(fixed.has(all[i]))continue;
          for(let j=i+1;j<all.length;j++){if(fixed.has(all[j]))continue;const a=all[i],b=all[j],ai=third(a),bi=third(b);if(a[ai]===b[bi])continue;
            const nextA=a.slice(),nextB=b.slice();[nextA[ai],nextB[bi]]=[b[bi],a[ai]];if(!okIds(nextA)||!okIds(nextB))continue;
            const rest=othersOf(all,i,j);
            if(square(pickValue(nextA,ai,[...rest,nextB]))+square(pickValue(nextB,bi,[...rest,nextA]))>square(pickValue(a,ai,[...rest,b]))+square(pickValue(b,bi,[...rest,a]))+1e-6){all[i]=nextA;all[j]=nextB;improved=true}}
          const a=all[i],ai=third(a);if(!isSupport(a[ai]))continue;
          own.filter(id=>isSupport(id)&&can(id)&&id!==a[ai]).forEach(id=>{const current=all[i],next=current.slice();next[third(current)]=id;const rest=othersOf(all,i),slot=third(current);if(okIds(next)&&pickValue(next,slot,rest)>pickValue(current,slot,rest)+1e-6){left[key(current[third(current)])]++;use(id);all[i]=next;improved=true}})}}
      // 서브 딜러 교환·교체: 예상 피해 × 사용감 × 궁합의 합이 늘 때만
      const worth=(ids,slot,others)=>this.teams.partyDamage(teamValue(ids)*this.ease(ids),{slots:ids.slice(),buff:null})*this.pairMul(ids,slot,others),
        subOf=ids=>{const main=this.teams.mainDps({slots:ids.slice()});return ids.findIndex(id=>id!==main&&!isSupport(id))},
        // 새로 들어가는 서브는 메인과 궁합·반주 시너지가 있어야 한다(메인 딜러끼리는 궁합 표에 있을 때만)
        subOk=(ids,id)=>{const main=this.teams.mainDps({slots:ids.slice()});return id===main||((role(id)!=="dps"||pairWeight(main,id)>0)&&synergizes(main,id))};
      for(let iteration=0,improved=true;improved&&iteration<4;iteration++){improved=false;
        for(let i=0;i<all.length;i++){if(fixed.has(all[i]))continue;
          // 파티 i의 서브를 파티 j에 주고, 파티 i는 j의 원래 서브 또는 남는 서브 중 가장 좋은 공명자를 받는다 (양쪽 순서 모두)
          for(let j=0;j<all.length;j++){if(j===i||fixed.has(all[j]))continue;const a=all[i],b=all[j],ai=subOf(a),bi=subOf(b);if(ai<0||bi<0)continue;
            const nextB=b.slice();nextB[bi]=a[ai];if(!okIds(nextB)||!subOk(nextB,a[ai]))continue;const mainA=this.teams.mainDps({slots:a.slice()});
            const pool=[b[bi],...own.filter(id=>can(id)&&!isSupport(id)&&key(id)!==key(mainA)&&synergizes(mainA,id))].filter((id,k,list)=>list.indexOf(id)===k);
            const rest=othersOf(all,i,j);let bestA=null,bestValue=worth(a,ai,[...rest,b])+worth(b,bi,[...rest,a])+1e-6;pool.forEach(id=>{const nextA=a.slice();nextA[ai]=id;if(!okIds(nextA)||!subOk(nextA,id))return;const value=worth(nextA,ai,[...rest,nextB])+worth(nextB,bi,[...rest,nextA]);if(value>bestValue){bestValue=value;bestA=nextA}});
            if(bestA){if(bestA[ai]!==b[bi]){left[key(b[bi])]++;use(bestA[ai])}all[i]=bestA;all[j]=nextB;improved=true}}
          const current=all[i],si=subOf(current);if(si<0)continue;const main=this.teams.mainDps({slots:current.slice()});
          own.filter(id=>can(id)&&!isSupport(id)&&key(id)!==key(main)&&!current.map(key).includes(key(id))&&synergizes(main,id)).forEach(id=>{const now=all[i],k=subOf(now);if(k<0)return;const next=now.slice();next[k]=id;
            const rest=othersOf(all,i);if(okIds(next)&&subOk(next,id)&&worth(next,k,rest)>worth(now,k,rest)+1e-6){left[key(now[k])]++;use(id);all[i]=next;improved=true}})}}
      // 겹치는 정석 서브: 피해가 더 많이 오르는 메인 딜러에게 넘기고, 내주는 쪽은 상대의 원래 서브나 남는 서브를 받는다(서포터끼리도 바꿔 본다).
      // 내주는 쪽이 받을 서브가 없으면 넘기지 않는다
      const claims=(main,id)=>role(main)==="dps"&&this.db.pairW(main,id)>=1,pairDamage=ids=>this.teams.partyDamage(teamValue(ids)*this.ease(ids),{slots:ids.slice(),buff:null});
      own.filter(id=>!isSupport(id)).forEach(id=>{
        const from=all.findIndex(ids=>!fixed.has(ids)&&ids.includes(id)&&ids.some(main=>main!==id&&claims(main,id)));if(from<0)return;
        const giver=all[from],loser=giver.find(main=>main!==id&&claims(main,id));
        const target=all.map((ids,index)=>({index,main:fixed.has(ids)||ids.includes(id)?null:ids.find(main=>claims(main,id)&&this.boost(main,id)>this.boost(loser,id)+1e-9)}))
          .filter(x=>x.main).sort((a,b)=>this.boost(b.main,id)-this.boost(a.main,id))[0];if(!target)return;
        const taker=all[target.index],subSlot=taker.findIndex(x=>x!==target.main&&!isSupport(x));if(subSlot<0)return;
        const old=taker[subSlot],pool=[old,...own.filter(x=>can(x)&&!isSupport(x)&&x!==old)].filter(x=>key(x)!==key(loser)&&(role(x)!=="dps"||pairWeight(loser,x)>0)&&synergizes(loser,x));
        const giverSupport=third(giver),takerSupport=third(taker),swaps=isSupport(giver[giverSupport])&&isSupport(taker[takerSupport])?[false,true]:[false];let best=null;
        pool.forEach(next=>swaps.forEach(swap=>{const a=giver.slice(),b=taker.slice();a[a.indexOf(id)]=next;b[subSlot]=id;if(swap)[a[giverSupport],b[takerSupport]]=[b[takerSupport],a[giverSupport]];
          if(!okIds(a)||!okIds(b))return;const value=pairDamage(a)+pairDamage(b);if(!best||value>best.value)best={value,a,b,next}}));
        if(!best)return;if(best.next!==old){left[key(old)]++;use(best.next)}all[from]=best.a;all[target.index]=best.b});
      const arrange=ids=>{const damage=ids.filter(id=>!isSupport(id)),supports=ids.filter(isSupport),slots=[damage[0]||null,damage[1]||null,supports.length?null:(damage[2]||null)];supports.forEach(id=>{if(!slots[2])slots[2]=id;else slots[slots.indexOf(null)]=id});return slots};
      return all.map(ids=>{const team={slots:arrange(ids),buff:null,example:false},buffs=[...this.bestBuffs(team)];team.buff=buffs[0]||null;return team})}
  }
  g.MP.RecommendationService=RecommendationService;
})(typeof window!=="undefined"?window:globalThis);
