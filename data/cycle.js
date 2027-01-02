/* =====================================================================
   종말 매트릭스 주기 데이터 — 주기가 바뀌면 이 파일만 고친다.
   ---------------------------------------------------------------------
   name, period      주기 이름과 기간 (화면 상단·주기 패널에 표시)
   endsAt            주기 종료 시각 (ISO, 시간대 포함). 헤더의 남은 시간 표시에 쓴다. 없으면 period 끝 날짜 04:00(UTC+8)
   bosses[]          등장 순서대로
     name            보스 이름
     hpMul, scoreMul, killBonus  (선택) HP 배율, 준 피해 점수 배율, 처치 보너스 점수
     res             저항 속성 id (glacio/fusion/electro/aero/spectro/havoc), 없으면 null
                     → 메인 딜러 속성이 같으면 정렬 시뮬레이션에서 피해 ×0.6
     note            한 줄 설명
     effects[]       kind: "benefit"(유리) | "threat"(주의), round: "2R+" 등(선택),
                     tags: 상성 판정용 조건 키(선택, 아래 cond와 같은 키), text: 설명
                     dmg, cond, up: (선택) 보스 진행 계산용. up = 유지율(0~1, 시간제한 효과가 켜져 있는 비율, 없으면 1). 받는 피해 %(감소는 음수, 중첩 효과는 최대 중첩 기준)와 적용 조건 키(없으면 모든 파티)
                     upBy:"offTune"  up × (1 + 파티 부조화 수치 누적 효율 증가 합 / 100), 최대 1 (공명자 파일 offTune)
                     noRes:1  cond를 채운 파티에는 이 효과가 켜져 있는 동안(up) 보스 속성 저항(res)을 없앤다. 「불리」 표시도 하지 않는다
                     stack:{per,max,full}  dmg 대신 — 이름이 다른 에코 어빌리티 수만큼 중첩(공명자 1명당 1 + echoExtra), 중첩당 per%, max중첩이면 full% 추가
   buffs[]           파워 서킷(강화 효과)
     id              아무 문자열 (examples와 사용자 편성이 이 값으로 선택)
     name, type      표시 이름, 분류
     effects[]       text: 설명, dmg: 피해 증가 %, cond: 적용 조건 키(없으면 무조건)
                     up: 유지율(0~1). 시간제한 효과가 전투 중 켜져 있는 비율(예측치). 없으면 1(항상)
                         cond:"shield" 효과는 파티 실드 공명자의 shieldUp(공명자 파일) 최댓값을 대신 쓴다
                     조건 키 목록은 index.html의 COND 표 참고
                     (basic heavy skill lib echo coord / glacio fusion electro aero spectro havoc /
                      negative frost burn erosion flare frazzle bane / tunability tuneD tuneW tuneC hack / unison shield)
   vigor2            배치 2회 공명자 id 목록
   emergency         긴급 공명자 {id, extraVigor, note} (없으면 null)
   dmgBonus          공명자별 피해 증가 % {id: 수치}
   partyBonus        공명 해방 후 파티 전체에 주는 피해 보너스 {id: {dmg, cond, text}} (그 공명자가 파티에 있으면 적용)
   source            출처 (주기 패널 아래 표시)
   examples          처음 방문자에게 보여 줄 예시 파티 [{slots:[id,id,id], buff:buffs의 id}]
   ===================================================================== */
window.MATRIX_CYCLE={
 name:"S3 악몽의 끝 · 1페이즈 (4.0)",
 period:"4.0 ~",  // 종료 날짜가 확인되면 "YYYY-MM-DD ~ YYYY-MM-DD"와 endsAt을 넣는다 (시즌 전체는 4.4 버전까지)
 bosses:[
  {name:"음험한 백로",res:"havoc",note:"인멸 메인 딜러는 피하는 편이 좋습니다. 조화 유지 파티(안나 등)가 유리합니다.",effects:[
    {kind:"benefit",tags:["tuneC"],dmg:30,cond:"tuneC",up:0.8,text:"조화 유지 · 이탈을 걸면 받는 피해 최종 30% 증가 (30초)"},
    // 치료를 받은 뒤 5초 — 치료 주기에 따라 다르다(예측치)
    {kind:"benefit",dmg:10,up:0.5,text:"치료를 받은 공명자는 5초 동안 주는 피해 최종 10% 증가"}]},
  {name:"하이와티아",res:"spectro",note:"회절 메인 딜러는 피하는 편이 좋습니다. 조화 파동 파티가 유리합니다.",effects:[
    {kind:"benefit",tags:["tuneW"],dmg:100,cond:"tuneWDmg",text:"받는 조화 파동 피해 최종 100% 증가"},
    {kind:"benefit",tags:["tuneW"],dmg:15,cond:"tuneW",up:0.6,text:"조화 파동 · 이탈 상태에서 조화도 파괴를 당하면 받는 피해 최종 15% 증가 (15초)"}]},
  {name:"폭주의 고릴라",res:"aero",note:"기류 메인 딜러는 피하는 편이 좋습니다. 조화도 파괴를 자주 하는 파티(모니에·루시엘 등)가 유리합니다.",effects:[
    // 조화도 파괴는 모든 공명자가 한다(부조화 수치가 가득 차면). 평균 중첩 = 기본 50%(예측치) × (1 + 파티 부조화 수치 누적 효율 증가)
    {kind:"benefit",tags:["tuneBreak"],dmg:50,up:0.5,upBy:"offTune",text:"조화도 파괴를 당하면 받는 피해 12.5% 증가 (전투 끝까지, 최대 4중첩)"},
    {kind:"threat",dmg:-20,text:"받는 피해 20% 감소"}]},
  {name:"태초의 여우의 별자리 · 천연",res:"electro",note:"전도 메인 딜러는 피하는 편이 좋습니다. 다만 합일 파티는 「역설」 2중첩이면 모든 속성 저항이 0이 됩니다.",effects:[
    {kind:"benefit",tags:["unison"],dmg:30,cond:"unison",up:0.8,noRes:1,text:"합일 대응 시 「역설」 1중첩(최대 2): 받는 피해 최종 15%씩 증가, 2중첩이면 모든 속성 저항 0"}]},
  {name:"매트릭스 미믹",res:null,hpMul:1.1,scoreMul:1.1,killBonus:1000,note:"특이점 확장 전용. 모든 속성 저항이 같습니다.",effects:[
    {kind:"benefit",tags:["any"],text:"준 피해가 1.1배 점수로 계산, 처치 시 1,000점 (S3 한정)"},
    {kind:"benefit",text:"보스를 처치하면 15초간 파티 전체 피해·경직 무효 (모든 보스 공통)"}]}
 ],
 buffs:[
  {id:"general",name:"공용 강화",type:"일반",effects:[{text:"적이 받는 모든 피해 +20%",dmg:20},{text:"적이 받는 공명 스킬 피해 +20%",dmg:20,cond:"skill"}]},
  {id:"negative",name:"이상 효과 강화",type:"이상효과",effects:[{text:"이상 효과를 건 대상이 받는 피해 +25% (30초)",dmg:25,cond:"negative"},{text:"적이 받는 불꽃 효과 피해 +80%",dmg:80,cond:"burnDmg"}]},
  {id:"basic",name:"기본 피해 강화",type:"에코 어빌리티 · 합일 · 실드",effects:[{text:"에코 어빌리티 피해 +65%",dmg:65,cond:"echo"},{text:"합일 대응 발동 시 주는 피해 +25% (30초)",dmg:25,cond:"unison",up:0.8},{text:"실드 획득 시 피해 +25% (2초)",dmg:25,cond:"shield",up:0.3}]},
  {id:"tune",name:"조화도 파괴 강화",type:"조화",effects:[{text:"조화도 이탈 부여 시 파티 전체 피해 +25% (30초)",dmg:25,cond:"tunability"},{text:"조화 유지 · 이탈 부여 시 파티 전체 피해 +20% (30초)",dmg:20,cond:"tuneC"},{text:"조화 유지 · 이탈을 건 공명자가 주는 피해 +30% (30초)",dmg:30,cond:"tuneCSelf"},{text:"조화 파동 · 이탈을 건 공명자가 주는 피해 +30% (30초)",dmg:30,cond:"tuneWSelf"}]}
 ],
 vigor2:["shorekeeper","mornye","verina","suisui","baizhi","buling","lily","lucielle"],
 emergency:{id:"rebecca",extraVigor:1,note:"이번 페이즈 한정 배치 횟수 +1"},
 dmgBonus:{roccia:20,brant:25,cantarella:25,camellya:25,phoebe:20,carlotta:25,zhezhi:20,yinlin:20,jinhsi:25,changli:25,jiyan:25,xiangliyao:25},
 partyBonus:{
  zhezhi:{dmg:30,cond:"skill",text:"절지 공명 해방 후 파티 공명 스킬 피해 보너스 +30% (30초)"},
  yinlin:{dmg:30,cond:"lib",text:"음림 공명 해방 후 파티 공명 해방 피해 보너스 +30% (30초)"},
  roccia:{dmg:20,cond:"havoc",text:"로코코 공명 해방 후 파티 인멸 피해 보너스 +20% (30초)"},
  phoebe:{dmg:20,cond:"spectro",text:"페비 공명 해방 후 파티 회절 피해 보너스 +20% (30초)"}
 },
 source:"게임 내 정보 · encore.moe (2026년 12월 27일 기준)",
 examples:[
  {slots:["suoming","anna","mornye"],buff:"tune"},
  {slots:["aemeath","lynae","mornye"],buff:"tune"},
  {slots:["hsin","suoming","lily"],buff:"basic"},
  {slots:["camellya","sanhua","verina"],buff:"general"}
 ]
};
