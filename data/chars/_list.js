/* =====================================================================
   공명자 데이터 — 공명자마다 파일 하나 (data/chars/<id>.js)
   새 공명자: 파일을 하나 만들고 아래 목록에 id를 추가한다. 목록 순서 = 기본 표시 순서(속성별).

   필드 (없는 값은 생략 — 역할·등급별 기본값을 쓴다)
     id, name, el, rar, role    기본 정보. role: dps 메인 딜러 / sub 서브 딜러 / support 서포터
     release                    출시 순서(클수록 최근)        eid   encore.moe 공명자 번호(이미지 받기용)
     quick                      (선택) 1 = 게임 태그 「빠른 협주」(짧게 나왔다 빠지는 교대용, encore.moe Tags). 자동 추천의 사용감에만 쓴다(강도에는 안 씀)
     region                     지역 id(아래 MP.REGIONS). 출시 버전으로 정한다 — 에코 등급 아이콘을 그 지역 것으로 보여 준다
     syn   {o, ob, p, w, m}     반주·메커니즘 (출처: encore.moe 반주·고유 스킬 설명)
             o  반주 요약 / ob 반주 버프 대상(basic·heavy·skill·lib·echo·coord·el·all)
             p  1이면 파티 전체 버프 / w 주력 피해 유형 / m 메커니즘(frost·burn·erosion·flare·frazzle·bane·anom·tuneD·tuneW·tuneC·hack·unison·shield·echo·coord)
     outro {v, cond, noSelf}    반주 버프 수치(%). cond: 파티에 메커니즘 m이 있으면 v 대신 cond.v
                                  (to:1 받는 쪽 본인이 m을 갖고 파티에 m 공명자 2명 이상 · rx:1 받는 쪽 본인이 m을 가짐)
                                v 키: all 전체 피해 · el 같은 속성 피해 · basic 등 피해 유형 · frost·burn 등 이상 효과 피해 부스트(그 이상 효과를 거는 공명자만)
                                chain: [{chain: 단계, v}] 그 체인부터 v에 더하는 반주 수치(cond와 상관없이 더한다). 키는 v와 같음
                                noSelf:1 파티 전체 반주를 쓴 본인은 받지 않음 ("○○를 제외한 파티 내 캐릭터")
     modes [{id, name, icon, …}] 공명 모드(루실라·에이메스·데니아·여우의 별자리·린네). 0번 = 게임 기본 모드
                                name: 게임 공식 명칭("공명 모드 · 서리") · icon: encore.moe RoleLabel 아이콘 파일 이름
                                모드마다 다른 필드(syn·outro·sets·profile·dps·amp·supCond 등)를 여기 적으면 그 모드일 때 공통 값 대신 쓴다
                                파티 칸에서 사용자가 고른 모드를 쓰고, 「자동」이면 모드 조합을 모두 계산해 가장 좋은 조합을 고른다. 에코 세팅은 모드별로 따로 저장한다
     modeKind                   (선택) "echo" = 게임 공명 모드가 아니라 파티별 에코 세팅만 나눈다(릴리: 합일 파티 / 에코 파티).
                                modes[]에 {id, name, short, fit}만 적고, 화면에는 「에코 세팅」으로 보인다. icon 없음
                                fit: 그 세팅을 쓰는 파티. "unison" 합일 공명자 2명 이상(본인 포함) · "echo" 합일 파티가 아니고 에코 딜러가 있음
     offTune                    (선택) 파티 전체 부조화 수치 누적 효율 증가(%) — 숫자 또는 0~6체인 표. 조화도 파괴를 더 자주 하게 한다(보스 효과 upBy:"offTune")
     tuneRespond                (선택) 1 = syn.m의 조화 종류(tuneD·tuneW·tuneC)에 대응만 하고 이탈을 직접 걸지 않는다(모니에·루시엘).
                                이탈을 걸어야 켜지는 효과(파워 서킷·보스 효과·supCond의 C.has)에서 세지 않는다
     echoExtra                  (선택) 스킬이 에코 어빌리티 발동으로 간주되는 횟수(이름이 다른 에코로 셈) — 보스 효과 stack(시길룸 「항로 이탈」)
     shieldUp                   (선택) 실드 유지율 0~1 — 실드 조건 효과(파워 서킷 등)의 유지율로 쓴다. 파티 중 가장 높은 값
     profile                    피해 비중(%) — Prydwen Calculations Damage Profile. other = 이상 효과·조화도 파괴 등
     dps, chain                 S0 기본 DPS, 0~6체인 DPS 배율 (Prydwen Calculations, 2026-11)
     rot, dpsTeam               Prydwen 한 바퀴 시간(초) · dps를 잴 때 함께 넣은 파티원 id 목록(빈 목록 = 혼자 잰 값). 같은 자료 시점
                                dps × rot = 한 바퀴 피해량. dpsTeam의 버프는 우리 계산식으로 빼서 버프 전 피해로 되돌린다
     chainStats                 체인으로 오르는 상시 스탯 [{chain: 단계, 스탯 키: 값}] — 파티에 넣고 필드에 꺼내면 스탯 화면에 보이는 값.
                                최종 스탯(공명력)에 더하고, 체인 배율에서는 그 몫을 나눠서 뺀다
     buffChain                  서포터 0~6체인 버프 배율(amp·supCond에 곱함). 없으면 공통표. supCond가 C.chain을 직접 쓰면 모두 1
     amp                        서포터(·일부 서브)의 파티 딜증(%) 추정치
     supCond(x, ids, main, C)   서포터 조건부 보정. 파티 ids의 공명자 x가 받는 추가 피해 {a, t}.
                                다른 공명자 정보는 C(중개자 컨텍스트)로만 읽는다: C.el(id) · C.has(id, 메커니즘[] — 직접 거는 것만) · C.share(id, 피해유형) · C.BONUS_BASE
     needs {m, mul, txt}        파티에 메커니즘 m을 가진 다른 공명자가 없으면 피해 × mul
     base                       90레벨 기본 [HP, 공격력, 방어력] (encore.moe)
     ijk                        '이 정도면 잘 키웠다' 기준 스탯 {main:[atk|hp, 값], cr, cd, el(3코 속성 개수), cfg, node}
                                출처: 아카라이브 명조 채널 위키 「이정도면 잘키웠다표」 (CC BY-SA 4.0), 2026-11-14 판
     guide, gb                  공식 공략 사이트(wuwaguide.kurogames.com, 「원스톱 육성 가이드」) 추천 스탯 · 게임 내 공명자 번호
                                {cr, cd, er, atk, hp, def, heal, el, skill} Lv.90 스탯 화면 기준. gt: '초과'(>) 조건인 항목, src: 공략 id
     er, erNote, erAdj          공명 효율 최소치(%) — 못 채우면 사이클이 밀린다. 출처: 위 위키 표(없으면 공식 추천 guide.er → 역할별 기본값)
                                erNote: 돌파·조합에 따른 차이(표시용), erAdj: 자동 보정 [{set, n, d}] — 해당 세트를 n개 이상 끼면 최소치 + d
     statScale                  주 스탯(atk|hp|def). 딜러 피해 배율과 서포터 유효 옵션·요약 표시에 사용
     hpConv                     (선택) 공격력 계수인데 HP로 강해지는 공명자. {cap, screen:{atk, el}, fight:{el}, mul:{피해 유형:{from, per}}}
                                값은 HP 1000당 증가량, HP는 cap까지만 센다. screen = 스탯 화면에 잡히는 몫, fight = 전투 중 몫,
                                mul = 그 피해 유형 배율이 HP from 초과 1000당 per% 증가. 피해는 공격력으로 계산하고, HP 부옵은 cap까지만 유효
     supportTargets             서포터의 비전투 최종 스탯 지원 기준 {atk|hp|def|er: 값}. 개인 피해용 크리티컬은 제외
     supportTargetAdjust       체인·세트 조건에 따른 공효 기준 수정 [{chain, set?, er}]
     nodes, sets                고유 스탯 노드 합계, 주력 에코 세트 (sets 출처: 위 위키)
     wtype, weapons             무기 종류, 무기별 성능 [무기 id, 기준 재련, 성능 %] (Prydwen Build 탭)
     defaultWeaponId            기본 장착 추천 무기 id. 서포터는 전용 무기 또는 지원 운용 추천 무기
     supportWeapons             수치 근거가 있는 지원 무기 효율만 기재. 개인 피해용 weapons와 분리
     teamWeaponBuff             무기가 파티 전원(장착자 포함)에게 주는 명시된 버프 {무기 id: [{atk|cd|echo|all: %, has?: [메커니즘]}]}
                                atk 공격력 · cd 크리티컬 피해 · echo 에코 피해 보너스 · all 전체 피해 보너스. has가 있으면 그 메커니즘을 가진 공명자만 받는다
     partyBuff                  딜러의 스킬이 파티 전원(본인 포함)에게 주는 피해 보너스 [{all: %, t: 설명}]. 체인 · 모드별 반주와 별개
     pairs                      자동 추천 궁합 {상대 id: 가중치} (1 = 정석 파트너, 0.5~0.8 = 무난한 대체)
   ===================================================================== */
(function(g){
const LIST=[
 "hiyuki","lucilla","suisui","carlotta","zhezhi","lingyang","sanhua","baizhi","youhu",
 "anna","mornye","aemeath","denia","jingran","lupa","galbrena","encore","changli","brant","mortefi","chixia",
 "hsin","suoming","augusta","rebecca","rover_e","calcharo","xiangliyao","yinlin","buling","yuanwu","lumi",
 "sigrika","ciaccona","cartethyia","iuno","qiuyuan","qingxiao","jiyan","rover_a","jianxin","aalto","yangyang",
 "lucielle","shorekeeper","lynae","verina","luuk","jinhsi","phoebe","zani","lucy","rover_s","lily",
 "chisa","xuanling","phrolova","cantarella","camellya","roccia","rover_h","danjin","taoqi"
];
g.MP.CHAR_LIST=LIST;
/* 지역 — 공명자가 출시된 버전으로 나눈다(사용자 기준). 순서 = 에코 등급 아이콘 번호(icons/grade/<등급>/<n>.webp) */
g.MP.REGIONS=[
 {id:"jinzhou",name:"금주",ver:"1.x"},
 {id:"rinascita",name:"리나시타",ver:"2.x"},
 {id:"lahairoi",name:"라하이로이",ver:"3.0~3.4"},
 {id:"mengzhou",name:"몽주",ver:"3.5~3.8"}
];
// 브라우저: 목록 순서대로 공명자 파일을 이어서 읽는다(파싱 중 동기 로드 → 본문 스크립트보다 먼저 등록됨)
if(typeof document!=="undefined"&&document.readyState==="loading"){
  const base=(document.currentScript&&document.currentScript.src||"").replace(/[^/]*$/,"");
  document.write(LIST.map(id=>`<script src="${base}${id}.js"><\/script>`).join(""));
}
})(typeof window!=="undefined"?window:globalThis);
