/* 루시엘 — 회절 · 5★ · 서포터 (4.0) */
MP.addChar({
  id:"lucielle", name:"루시엘", el:"spectro", rar:5, role:"support",
  release:79, eid:1513,  // 출시 순서 · encore.moe 번호(이미지) — 지역(region)은 4.x 지역이 정해지면 넣는다

  // 반주·메커니즘 (출처: encore.moe 반주·공명 회로 설명). m은 게임 태그 「조화 파동 대응」「조화 유지 대응」 (모니에와 같은 방식)
  syn:{o:"파티 전체 피해 +25% (30초)",ob:["all"],p:1,w:[],m:["tuneW","tuneC"]},
  tuneRespond:1,  // 조화도 이탈에 대응만 하고 직접 걸지 않는다
  // 파티 딜증(%)
  amp:25,
  // 파티 부조화 수치 누적 효율 증가(%) 0~6체인: 공명 해방 「회수 채비」 +50% (30초), 2체인 「빚어낸 심장 · 기습」 +20% 더
  offTune:[50,50,70,70,70,70,70],
  // supCond가 체인을 직접 읽으므로 버프 배율은 모두 1
  buffChain:[1,1,1,1,1,1,1],
  // 빚어낸 심장(회수 채비를 가진 캐릭터, 30초): 공효 100% 초과분 0.8%당 공격력 0.1%, 최대 20% (공효 260%)
  //   · 조화 파동/유지 · 이탈을 건 캐릭터 = 동조 + 추격 (공격력 최대 +40%)
  //   · 파티에 조화 유지 · 이탈을 거는 캐릭터가 있으면 나머지 파티원도 동조 (최대 +20%)
  //   · 1체인: 공명 해방 때 파티 전원에게 동조 + 추격
  //   · 2체인 「기습」: 이탈을 건 캐릭터 크리티컬 피해 = 공효 100% 초과분 1%당 0.25%, 최대 40%
  supCond(x,ids,main,C){const er=C.stat("lucielle","er"),over=Math.max(0,er-100),per=Math.min(20,over/8),chain=C.chain("lucielle");
    const applier=C.has(x,["tuneW","tuneC"]),concord=ids.some(y=>y!=="lucielle"&&C.has(y,["tuneC"]));
    const n=chain>=1||applier?2:concord?1:0;let a=n*per/100/C.ATK_BASE;const t=[];
    if(n&&per>0)t.push(`빚어낸 심장: 공격력 +${(n*per).toFixed(1)}%`);
    if(chain>=2&&applier){const cd=Math.min(40,over*0.25),crit=C.combatCrit(x),cr=Math.min(100,Math.max(0,crit.cr))/100;
      if(cd>0){a+=(cr*cd/100)/(1+cr*(crit.cd/100-1));t.push(`기습(2체인): 크리티컬 피해 +${cd.toFixed(1)}%`)}}
    return {a,t}},

  // 90레벨 기본 [HP, 공격력, 방어력]
  base:[16713,288,1100],
  // 공명 효율: 공명 해방 피해와 빚어낸 심장 · 내일을 품은 맹세 효과가 공효 250~260%에서 최대
  erBuffCap:260,
  supportTargets:{er:260},
  defaultWeaponId:21030086,
  // 미야오: HP를 최대치의 10% 이상 차감할 때마다 1스택, 3스택이면 파티 전원 공격력 +20% (30초). 루시엘은 「빚어낸 심장」을 얻을 때 HP 15%를 깎는다
  teamWeaponBuff:{21030086:[{atk:20}]},
  supportWeapons:[[21030086,1,100]],
  statScale:"hp",
  gb:1513,
  // 고유 스탯 노드 합계
  nodes:{heal:12,"hp%":12},
  // 주력 에코 세트 [세트, 개수, …]
  sets:[["내일을 품은 맹세",5]],

  // 무기 종류
  wtype:3,
  // 자동 추천 궁합 (추정 — 공식 공략·Prydwen 자료가 아직 없다). 조화 파동 · 유지 이탈을 거는 딜러와 맞는다
  pairs:{anna:0.8,aemeath:0.7,lynae:0.6},
});
