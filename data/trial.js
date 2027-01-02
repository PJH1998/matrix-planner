/* =====================================================================
   체험 세팅 기준 — 육성하지 않은 공명자를 매트릭스 체험 세팅으로 계산할 때 쓴다.
   게임에서 체험 세팅을 확인한 뒤 이 파일만 고치면 된다. 계산 코드는 CharDB.trialSpec(id)로만 읽는다.
   ---------------------------------------------------------------------
   source     최종 스탯 출처: "guide" 공식 가이드 추천 스탯(공명자 파일의 guide) | "ijk" 이잘키 기준 스탯
   fallback   source에 값이 없는 공명자가 쓰는 기준
   weapon     "default" 게임 기본 지급 무기(5성은 상시 5성 무기, 4성은 4성 무기) | "signature" 전용 무기(defaultWeaponId)
   chain      체인 단계. null이면 사용자가 정한 체인을 따른다
   stats      공명자별로 직접 덮어쓰는 최종 스탯 {id: {atk, hp, def, cr, cd, er, el}} (없으면 source 기준)
   ===================================================================== */
MP.TRIAL={
  source:"guide",
  fallback:"ijk",
  weapon:"default",
  chain:0,
  stats:{
    lucielle:{er:260},  // 공식 가이드가 아직 없어 지원 기준(supportTargets)과 같은 값
    // 예: hiyuki:{cr:70, cd:250, er:120, atk:2200},
  }
};
