(function(g){
  const TUNE_KINDS=["tuneD","tuneW","tuneC"];
  /* 파티 강도 = Σ(딜러 한 바퀴 피해 × (1 + 받는 버프)) ÷ (Σ 딜러 한 바퀴 시간 + 서포터 1명당 7초)
                × (1 + 파티 딜증) × (1 + 메커니즘·조합 시너지) × strengthScale
     딜러는 1:1로 더한다(서브 딜러도 자기 로테이션을 다 한다고 본다). 메인 = 개인 피해가 가장 큰 딜러(버프 대상·표시용).
     반주는 두 교대 방향 중 실제 이득이 큰 쪽을 선택한다. strengthScale은 예전 강도 눈금(보스 회귀식)에 맞춘 상수다(공식 가이드 스탯 기준 중앙값을 맞춤, scripts/compare-strength.mjs).
     보스 피해는 상위권 실측 회귀식 (강도 / 37.8)^1.07을 사용하며 숙련도와 속성 저항을 별도로 반영한다.
     공명 모드: 파티 칸의 모드 배지에서 사용자가 고른 모드(team.modes)는 그대로 쓴다. 고르지 않은(자동) 공명자만
     모드 조합(최대 2×2×2)을 모두 계산해 가장 좋은 조합을 쓴다(bestModes).
     기준 = 파워 서킷까지 반영한 강도 × 이번 주기 보스 효과·속성 저항 배율 평균. 메커니즘·조합 시너지 보너스는 빼고 비교한다
     (모니에처럼 메커니즘이 여럿인 파티원과 "다른" 메커니즘을 맞추면 보너스가 늘어 실제 버프를 잃는 모드가 뽑히는 것을 막는다).
     같으면 시너지 보너스, 그다음 게임 기본 모드 순. 결과의 modes에 고른 모드를 남긴다.
     메인 딜러는 에코를 넣은 모드 중에서만 고르고(modeCandidates), 서브 · 서포터는 파티에 맞는 모드를 먼저 고른다.
     고른 모드의 칸이 비어 있으면 다른 모드 칸에 넣은 에코를 빌려 계산한다(EchoCalculator.withBorrow, 결과의 borrowed). */
  class TeamCalculator{
    constructor({state,charMap,cycle,charDb,bossDb,echoDb,characters,echoes,condWeight,selectedBuff,damageLabels,mechanicLabels,elementLabels,anomalies}){
      this.state=state;this.charMap=charMap;this.cycle=cycle;this.db=charDb;this.bossDb=bossDb;this.echoDb=echoDb;this.characters=characters;this.echoes=echoes;
      this.condWeight=condWeight;this.selectedBuff=selectedBuff;this.damageLabels=damageLabels;this.mechanicLabels=mechanicLabels;this.elementLabels=elementLabels;this.anomalies=anomalies;
      this.atkBase=2;this.strengthScale=.00061;this.strengthRef=37.8;this.damageExp=1.07;this.maxRounds=bossDb.MAX_ROUNDS;
      // 숙련도 단계 (키는 저장값이라 바꾸지 않는다. top = 실측 기준. skilled는 1.6.3에 추가)
      this.skillLevels={top:{label:"장인",mul:1},skilled:{label:"숙련",mul:.9},good:{label:"보통",mul:.8},normal:{label:"뉴비",mul:.65}};this.cache=new Map();
    }
    synOf(id){return this.db.syn(id)}
    typeShare(id,key){return this.db.typeShare(id,key)}
    hasMechanic(id,mechanics){return this.db.has(id,mechanics)}
        outroValues(giver,ids,receiver){return this.characters.supports.outroValues(giver,ids,receiver)}
    outroGain(giver,receiver,ids){return this.characters.supports.outroGain(giver,receiver,ids)}
    usesAmp(id){return this.characters.supports.usesAmp(id)}
    outroMap(ids,main){const run=order=>{const gain={},from={},links=[];ids.forEach(id=>{gain[id]=0;from[id]=0});let value=0;
        ids.forEach(giver=>{if(this.usesAmp(giver)||!this.outroValues(giver,ids))return;
          const add=(receiver,party)=>{const amount=this.outroGain(giver,receiver,ids);if(amount<=0)return;gain[receiver]+=amount;if(receiver!==giver)from[receiver]+=amount;value+=this.characters.damage(receiver)*amount;links.push({from:giver,to:receiver,e:amount,party})};
          if(this.synOf(giver).p)ids.forEach(receiver=>add(receiver,1));else if(order.length>1)add(order[(order.indexOf(giver)+1)%order.length],0)});return {gain,from,links,val:value}};
      const a=run(ids),b=ids.length>2?run([ids[0],ids[2],ids[1]]):a;return a.val>=b.val?a:b}
    // 파워 서킷 + 파티 보너스(공명 해방 후 파티 버프, cycle.partyBonus — 그 공명자가 파티에 있을 때)
    // 파워 서킷은 「최종 피해」라 그대로 곱하고, 파티 보너스는 「피해 보너스」라 다른 피해 보너스처럼 bonusBase(1.9)로 나눈다(1.6.14)
    // 효과 유지율: 실드 조건 효과는 파티 실드 공명자의 shieldUp 중 최댓값(없으면 effect.up), 그 밖엔 effect.up(없으면 1)
    // upBy:"offTune" 효과(조화도 파괴 중첩 등)는 유지율 × (1 + 파티 부조화 수치 누적 효율 증가 합 / 100), 최대 1
    upOf(effect,team){const base=effect.up==null?1:+effect.up;
      if(effect.upBy==="offTune"){const rate=1+team.slots.filter(Boolean).reduce((a,id)=>a+(this.db.offTune?this.db.offTune(id,this.echoes.chainOf(id)):0),0)/100;return Math.min(1,base*rate)}
      if(effect.cond!=="shield")return base;
      const best=Math.max(0,...team.slots.filter(Boolean).map(id=>this.db.shieldUp?this.db.shieldUp(id):0));return best>0?best:base}
    circuitMul(team,id){const buff=this.selectedBuff(team),party=this.bossDb.partyBonus?this.bossDb.partyBonus():{};
      const effects=[...((buff&&buff.effects)||[]),...team.slots.filter(x=>x&&party[x]).map(x=>party[x])];if(!effects.length)return {mul:1,hits:[]};let add=0,bonus=0;const own=new Set(Object.values(party)),hits=[];
      effects.forEach(effect=>{const value=+effect.dmg||0,up=this.upOf(effect,team),weight=value?this.condWeight(effect.cond,team,id)*up:0;if(weight>0){if(own.has(effect))bonus+=value*weight;else add+=value*weight;hits.push(effect.text+(weight<1?` (${Math.round(weight*100)}% 적용)`:""))}});return {mul:(1+add/100)*(1+bonus/100/this.characters.bonusBase),hits}}
    setFxGain(effect,id){return this.characters.supports.setFxGain(effect,id)}
    // 메인 = 파티 딜러 중 개인 피해가 가장 큰 공명자 (딜러가 없으면 첫 공명자)
    mainDps(team){const ids=team.slots.filter(Boolean);if(!ids.length)return null;const map=this.charMap(),dealers=ids.filter(id=>map[id]&&map[id].role!=="support");
      return dealers.length?dealers.slice().sort((a,b)=>this.characters.damage(b)-this.characters.damage(a))[0]:ids[0]}
    pairLinks(a,b){const out=[],sa=this.synOf(a),sb=this.synOf(b),ca=this.charMap()[a],cb=this.charMap()[b];if(!ca||!cb)return out;
      const outro=(from,to,source,target,cf,ct)=>{const hit=(source.ob||[]).filter(type=>(target.w||[]).includes(type)).map(type=>this.damageLabels[type]);
        (source.ob||[]).filter(type=>this.anomalies.includes(type)&&(target.m||[]).includes(type)).forEach(type=>hit.push(this.mechanicLabels[type]+" 피해"));
        if((source.ob||[]).includes("el")&&cf.el===ct.el&&(target.w||[]).length)hit.unshift(this.elementLabels[ct.el]+" 피해");
        if(hit.length)out.push({k:"outro",from,to,n:hit.length,txt:`${cf.name} → ${ct.name} · ${hit.join("·")}`})};
      outro(a,b,sa,sb,ca,cb);outro(b,a,sb,sa,cb,ca);const ma=sa.m||[],mb=sb.m||[],
        // 조화 종류는 둘 중 한 명이라도 이탈을 걸어야 연결된다(대응만 하는 모니에·루시엘끼리는 연결하지 않음)
        shared=ma.filter(type=>mb.includes(type)&&(!TUNE_KINDS.includes(type)||this.db.applies(a,[type])||this.db.applies(b,[type])));
      if(ma.includes("anom")&&!mb.includes("anom"))shared.push(...mb.filter(type=>this.anomalies.includes(type)));
      if(mb.includes("anom")&&!ma.includes("anom"))shared.push(...ma.filter(type=>this.anomalies.includes(type)));
      const needsCoord=id=>((this.db.needs(id)||{}).m)==="coord";
      [...new Set(shared)].filter(type=>type!=="coord"||needsCoord(a)||needsCoord(b)).forEach(type=>out.push({k:"mech",tag:type,txt:this.mechanicLabels[type]}));return out}
    teamSynergy(team){const ids=team.slots.filter(Boolean),adj=[false,false,false];let links=[];
      for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=team.slots[i],b=team.slots[j];if(a&&b)links.push(...this.pairLinks(a,b).map(link=>({...link,i,j})))}
      const best={};links.filter(link=>link.k==="outro"&&!this.synOf(link.from).p).forEach(link=>{const old=best[link.from],rank=x=>x.n*10+(this.charMap()[x.to].role==="dps"?1:0);if(!old||rank(link)>rank(old))best[link.from]=link});
      links=links.filter(link=>link.k!=="outro"||this.synOf(link.from).p||best[link.from]===link);links.forEach(link=>{if(link.j===link.i+1)adj[link.j]=true;else adj.wrap=true});
      return {links,adj,combos:this.db.combos().filter(combo=>combo.ids.every(id=>ids.includes(id))&&Object.entries(combo.modes||{}).every(([id,mode])=>this.db.modeId(id)===mode))}}
    /* 공명 모드 */
    // 비교할 모드: 에코(또는 직접 입력한 스탯)를 넣은 모드가 하나라도 있으면 그 모드들만.
    // 빈 모드는 체험 세팅 스탯으로 계산돼, 실제 에코를 넣은 모드보다 강하게 나와 뽑히는 것을 막는다. 하나도 없거나 체험 세팅이면 모든 모드
    // 에코 세팅만 나누는 공명자(릴리)는 빈 세팅끼리 결과가 같으므로, 넣은 세팅이 없으면 첫 세팅만 계산한다
    modeCandidates(id){const all=this.db.modes(id).map(m=>m.i),set=all.filter(i=>this.db.withModes({[id]:i},()=>!this.echoes.usesTrialStats(id)));return set.length?set:(this.db.echoModes&&this.db.echoModes(id)?[0]:all)}
    // 사용자가 이 파티에 고른 모드(team.modes). 모드 공명자이고 번호가 맞을 때만
    fixedModes(team){const out={},picked=team.modes||{};team.slots.forEach(id=>{if(!id||!this.db.hasModes(id))return;const i=picked[id];if(Number.isInteger(i)&&i>=0&&i<this.db.modes(id).length)out[id]=i});return out}
    // 조화도 이탈 종류 맞추기(1.6.10): 메인 딜러(역할 dps)가 조화 밀집/파동/유지 대응이면, 서브·서포터 모드 공명자는 같은 종류를 거는 모드를 쓴다
    // (Prydwen: 린네는 에이메스와 조화 파동, 루크 · 청소와 조화 밀집 / 안나는 에이메스와 조화 파동). 같은 종류 모드가 없으면 제한하지 않는다
    tuneOf(map,id){return this.db.withModes(map,()=>(this.synOf(id).m||[]).filter(m=>TUNE_KINDS.includes(m)))}
    tuneAligned(team,map){const roles=this.charMap(),mains=team.slots.filter(id=>id&&roles[id]&&roles[id].role==="dps");
      const want=[...new Set(mains.flatMap(id=>this.tuneOf(map,id)))];if(!want.length)return true;
      return Object.keys(map).filter(id=>!mains.includes(id)).every(id=>{const own=this.tuneOf(map,id);if(!own.length||own.some(m=>want.includes(m)))return true;
        return !this.db.modes(id).some(mode=>this.tuneOf(Object.assign({},map,{[id]:mode.i}),id).some(m=>want.includes(m)))})}
    // 에코 세팅 공명자(릴리)의 세팅이 파티 종류(modes[].fit)에 맞는지. 합일 파티 = 합일 공명자 2명 이상, 에코 파티 = 그 밖에 에코 딜러가 있는 파티. 둘 다 아니면 제한하지 않는다
    partyKind(team,map){return this.db.withModes(map,()=>{const ids=team.slots.filter(Boolean),roles=this.charMap();
      if(ids.filter(id=>this.db.has(id,["unison"])).length>=2)return "unison";
      return ids.some(id=>roles[id]&&roles[id].role!=="support"&&(this.db.has(id,["echo"])||(this.synOf(id).w||[]).includes("echo")))?"echo":null})}
    setFits(team,map){const ids=Object.keys(map).filter(id=>this.db.echoModes(id));if(!ids.length)return true;const kind=this.partyKind(team,map);
      return !kind||ids.every(id=>this.db.modeFit(id,map[id])===kind||!this.db.modes(id).some(m=>this.db.modeFit(id,m.i)===kind))}
    /* 비교할 모드 조합: 메인 딜러(역할 dps)는 에코를 넣은 모드만 → 나머지는 메인 딜러의 이탈 종류와 파티 종류에 먼저 맞추고
       → 남은 것 중 빈 칸(다른 모드의 에코를 빌려야 하는 모드)이 가장 적은 조합(메인 딜러의 모드마다 따로 비교 — 서브의 빈 칸 때문에 메인의 모드가 바뀌지 않게). 직접 고른 모드는 그대로 둔다 */
    bestModes(team){const ids=team.slots.filter(id=>id&&this.db.hasModes(id));if(!ids.length)return {};const fixed=this.fixedModes(team),roles=this.charMap(),filled={};
      ids.forEach(id=>{filled[id]=this.modeCandidates(id)});
      let combos=this.db.modeCombos(ids).filter(map=>ids.every(id=>fixed[id]!=null?map[id]===fixed[id]:!(roles[id]&&roles[id].role==="dps")||filled[id].includes(map[id])));
      const keep=test=>{const next=combos.filter(test);if(next.length)combos=next};
      keep(map=>this.tuneAligned(team,map));keep(map=>this.setFits(team,map));
      const empty=map=>ids.filter(id=>!filled[id].includes(map[id])).length,least={};
      const mainKey=map=>ids.filter(id=>roles[id]&&roles[id].role==="dps").map(id=>map[id]).join();
      combos.forEach(map=>{const key=mainKey(map);least[key]=Math.min(least[key]==null?Infinity:least[key],empty(map))});keep(map=>empty(map)===least[mainKey(map)]);
      if(combos.length<2)return combos[0]||{};
      let best=combos[0],bestValue=null;combos.forEach(map=>{const value=this.db.withModes(map,()=>this.echoes.withBorrow(()=>this.modeValue(team)));
        if(!bestValue||value[0]>bestValue[0]*(1+1e-9)||(Math.abs(value[0]-bestValue[0])<=bestValue[0]*1e-9&&value[1]>bestValue[1]*(1+1e-9))){bestValue=value;best=map}});return best}
    // [시너지 보너스를 뺀 값, 넣은 값]
    modeValue(team){const result=this.teamCalcRaw(team),bosses=this.bossDb.bosses(),boss=bosses.length?bosses.reduce((sum,b)=>sum+this.resistance(team,b).mul*this.bossMul(team,b),0)/bosses.length:1;
      return [result.total/(1+result.syn/100)*boss,result.total*boss]}
    // 파티 team에 고른 모드로 fn을 실행한다(화면에서 파티 카드를 그릴 때)
    inModes(team,fn){const cached=this.cache.get(team);return this.db.withModes(cached&&cached.modes?cached.modes:this.bestModes(team),()=>this.echoes.withBorrow(fn))}
    teamCalc(team){const modes=this.bestModes(team);return this.db.withModes(modes,()=>this.echoes.withBorrow(()=>Object.assign(this.teamCalcRaw(team),{modes,borrowed:this.borrowedOf(team)})))}
    // 다른 모드 칸의 에코를 빌려 계산한 공명자 [{id, from: 빌려 온 모드}]
    borrowedOf(team){return team.slots.filter(Boolean).map(id=>({id,from:this.echoes.borrowedFrom(id)})).filter(x=>x.from!=null)}
    teamCalcRaw(team){const ids=team.slots.filter(Boolean),result={base:0,circuit:0,amp:0,syn:0,total:0,main:null,gain:{},links:[],weak:[],needs:[],supx:[],partyx:[],setx:[],weaponx:[],parts:[],time:0};if(!ids.length)return result;
      const main=this.mainDps(team),map=this.charMap();result.main=main;const outro=this.outroMap(ids,main);result.gain=outro.gain;result.links=outro.links;
      this.characters.supports.teamBuffs(ids,main,outro.gain,result);
      const noSupport=!ids.some(id=>map[id].role==="support");let damage=0,circuitDamage=0,time=0;
      ids.forEach(id=>{let weight=1;const support=map[id].role==="support",ampIn=ids.filter(x=>x!==id&&map[x].role!=="support").reduce((sum,x)=>sum+this.characters.amp(x),0)/100;
        if(noSupport&&ids.length===3&&outro.from[id]+ampIn<this.characters.noSynergyMin){weight*=this.characters.noSynergyWeight;result.weak.push(id)}
        const need=this.db.needs(id);if(need&&!ids.some(x=>x!==id&&(this.synOf(x).m||[]).includes(need.m))){weight*=need.mul;result.needs.push(id)}
        time+=this.characters.rot(id);if(support)return;
        const personal=this.characters.damage(id),value=personal*weight*(1+outro.gain[id]);damage+=value;circuitDamage+=value*this.circuitMul(team,id).mul;result.parts.push({id,dmg:personal,rot:this.characters.rot(id),value})});
      result.time=time;
      result.amp=ids.filter(id=>id!==main).reduce((sum,id)=>sum+this.characters.amp(id),0);
      const synergy=this.teamSynergy(team),seen=new Set();let syn=0;synergy.links.forEach(link=>{if(link.k==="mech"&&!seen.has(link.tag)){seen.add(link.tag);syn+=this.characters.synergyBonus.mech}});
      syn+=synergy.combos.length*this.characters.synergyBonus.combo;result.syn=Math.min(this.characters.synergyBonus.cap,syn);const multiplier=(1+result.amp/100)*(1+result.syn/100)*(time>0?this.strengthScale/time:0);
      result.base=damage*multiplier;result.total=circuitDamage*multiplier;result.circuit=result.total-result.base;return result}
    teamBase(team){return (this.cache.get(team)||this.teamCalc(team)).base}
    teamScore(team){return (this.cache.get(team)||this.teamCalc(team)).total}
    // 숙련도: 파티에 따로 고른 값(team.skill)이 있으면 그 값, 없으면 위쪽 전체 숙련도(state.skill)
    skillOf(team){const own=team&&team.skill;return own&&this.skillLevels[own]?own:(this.skillLevels[this.state().skill]?this.state().skill:"top")}
    skillMul(team){return this.skillLevels[this.skillOf(team)].mul}
    partyDamage(score,team){return Math.pow(Math.max(0,score)/this.strengthRef,this.damageExp)*this.skillMul(team)}
    // 보스 효과 피해 %. stack:{per,max,full}이면 이름이 다른 에코 어빌리티 수(공명자 1명당 1 + 스킬이 에코 어빌리티로 간주되는 횟수 echoExtra)만큼
    // 중첩: 중첩당 per%, max중첩이면 full% 추가. 아니면 dmg
    effectDmg(effect,team){const st=effect.stack;if(!st)return +effect.dmg||0;
      const n=team.slots.filter(Boolean).reduce((a,id)=>a+1+(this.db.echoExtra?this.db.echoExtra(id):0),0),k=Math.min(+st.max||0,n);
      return k*(+st.per||0)+(k>=(+st.max||0)?(+st.full||0):0)}
    // 보스 효과(cycle.bosses[].effects[].dmg/cond) 배율: 효과마다 (1 + dmg × 파티 딜러 피해 중 조건 비중), 효과끼리는 곱한다 (최종 피해 배율)
    bossMul(team,boss){const map=this.charMap(),dealers=team.slots.filter(id=>id&&map[id]&&map[id].role!=="support"),dmg=dealers.map(id=>this.characters.damage(id)),sum=dmg.reduce((a,b)=>a+b,0);
      return (boss.effects||[]).reduce((mul,effect)=>{const value=this.effectDmg(effect,team)*this.upOf(effect,team);if(!value)return mul;const weight=!effect.cond?1:sum>0?dealers.reduce((a,id,i)=>a+dmg[i]*this.condWeight(effect.cond,team,id),0)/sum:0;return mul*(1+value*weight/100)},1)}
    /* 보스 속성 저항 배율. 보스 효과에 noRes가 있고(천연 「역설」 2중첩: 모든 속성 저항 0) 파티가 그 조건을 채우면 저항을 받지 않는 것으로 본다.
       켜져 있는 시간(up)만큼만 저항을 없애고, 나머지 시간은 저항을 받는다. resisted = 화면 표시·정렬에서 불리로 볼지 */
    resBroken(team,boss){return (boss.effects||[]).filter(effect=>effect.noRes&&team.slots.some(id=>id&&this.condWeight(effect.cond,team,id)>0)).reduce((max,effect)=>Math.max(max,this.upOf(effect,team)),0)}
    resistance(team,boss){const main=this.mainDps(team),base=this.bossDb.resMul(boss,main&&this.charMap()[main].el);if(base>=1)return {mul:1,resisted:false};
      const up=this.resBroken(team,boss);return {mul:1-(1-base)*(1-up),resisted:!(up>0)}}
    simulate(teams){const bosses=this.bossDb.bosses(),live=teams.filter(team=>team.slots.some(Boolean)),res=teams.map(()=>({hits:[]}));if(!bosses.length||!live.length)return {progress:0,res,bad:0};
      const bossHp=this.bossDb.hp;let bossIndex=0,round=1,hp=bossHp(bosses[0],1),progress=0,bad=0;
      teams.forEach((team,teamIndex)=>{if(!team.slots.some(Boolean))return;this.inModes(team,()=>{let damage=this.partyDamage(this.teamScore(team),team);
        while(damage>1e-9&&round<=this.maxRounds){const boss=bosses[bossIndex],{mul:resistance,resisted}=this.resistance(team,boss),eff=resistance*this.bossMul(team,boss);if(!res[teamIndex].hits.length&&resisted)bad++;
          const maxHp=bossHp(boss,round),hit={name:boss.name,round,resisted,from:hp/maxHp*100,left:0,pts:0};res[teamIndex].hits.push(hit);const points=dealt=>this.bossDb.points(dealt,boss,round);
          if(damage*eff>=hp){damage-=hp/eff;progress+=hp/maxHp;hit.pts=points(hp)+this.bossDb.killBonus(boss);bossIndex++;if(bossIndex>=bosses.length){bossIndex=0;round++}hp=bossHp(bosses[bossIndex],round)}
          else{hp-=damage*eff;progress+=damage*eff/maxHp;hit.pts=points(damage*eff);hit.left=hp/maxHp*100;damage=0}}})});
      res.forEach(result=>result.pts=result.hits.reduce((sum,hit)=>sum+hit.pts,0));return {progress,res,bad,total:res.reduce((sum,result)=>sum+result.pts,0)}}
    permutations(values){if(values.length<=1)return [values];const out=[];values.forEach((value,index)=>this.permutations(values.slice(0,index).concat(values.slice(index+1))).forEach(row=>out.push([value].concat(row))));return out}
    bestOrder(){this.cache.clear();this.state().teams.forEach(team=>this.cache.set(team,this.teamCalc(team)));try{return this.bestOrderInternal()}finally{this.cache.clear()}}
    bestOrderInternal(){const live=this.state().teams.filter(team=>team.slots.some(Boolean)),empty=this.state().teams.filter(team=>!team.slots.some(Boolean)),scores=new Map(live.map(team=>[team,this.teamScore(team)]));
      const value=order=>{const run=this.simulate(order);let inversions=0;for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++)if(scores.get(order[i])>scores.get(order[j])*1.05)inversions++;return run.progress-.15*run.bad-.03*inversions};
      let best=live.slice().sort((a,b)=>scores.get(a)-scores.get(b)),bestValue=value(best);
      if(live.length<=8)this.permutations(live).forEach(order=>{const v=value(order);if(v>bestValue){bestValue=v;best=order}});
      else{let improved=true;while(improved){improved=false;for(let i=0;i<best.length;i++)for(let j=i+1;j<best.length;j++){const order=best.slice();[order[i],order[j]]=[order[j],order[i]];const v=value(order);if(v>bestValue){bestValue=v;best=order;improved=true}}}}
      return best.concat(empty)}
  }
  g.MP.TeamCalculator=TeamCalculator;
})(typeof window!=="undefined"?window:globalThis);
