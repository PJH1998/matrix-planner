import assert from "node:assert/strict";
import test from "node:test";

import { loadCurrentApp } from "./helpers/load-current-app.mjs";

// 1.4 공명 모드: 루실라·에이메스·데니아·여우의 별자리·린네는 모드마다 반주·메커니즘·에코 세팅을 따로 갖는다
test("공명 모드 공명자와 게임 공식 명칭", () => {
  const app = loadCurrentApp();
  assert.deepEqual(app.modeIds(), ["lucilla", "anna", "aemeath", "denia", "hsin", "lynae", "lily"]);
  const names = id => app.modes(id).map(m => m.name);
  assert.deepEqual(names("lucilla"), ["공명 모드 · 서리", "공명 모드 · 에코"]);
  assert.deepEqual(names("aemeath"), ["공명 모드 · 조화 파동", "공명 모드 · 불꽃"]);
  assert.deepEqual(names("denia"), ["공명 모드 · 불꽃", "공명 모드 · 조화 밀집"]);
  assert.deepEqual(names("hsin"), ["공명 모드 · 합일", "공명 모드 · 전자"]);
  assert.deepEqual(names("lynae"), ["공명 모드 · 조화 파동", "공명 모드 · 조화 밀집"]);
  assert.deepEqual(names("anna"), ["공명 모드 · 조화 유지", "공명 모드 · 조화 파동"]);
  assert.deepEqual(app.modes("lucilla").map(m => m.short), ["서리", "에코"]);
  assert.ok(app.modes("hsin").every(m => m.icon));
});

test("모드마다 메커니즘과 반주가 따로다 (두 모드를 동시에 갖지 않는다)", () => {
  const app = loadCurrentApp();
  assert.deepEqual(app.inModes({ lucilla: 0 }, "syn", "lucilla").m, ["frost"]);
  assert.deepEqual(app.inModes({ lucilla: 1 }, "syn", "lucilla").m, ["echo"]);
  assert.deepEqual(app.inModes({ lynae: 0 }, "syn", "lynae").m, ["tuneW"]);
  assert.deepEqual(app.inModes({ lynae: 1 }, "syn", "lynae").m, ["tuneD"]);
  assert.equal(app.inModes({ lucilla: 0 }, "syn", "lucilla").p, 1);   // 서리: 적 디버프(파티 전체)
  assert.equal(app.inModes({ lucilla: 1 }, "syn", "lucilla").p, undefined); // 에코: 다음 캐릭터
});

test("에코 세팅은 모드마다 따로 저장하고, 첫 모드는 기존 저장 위치를 그대로 쓴다", () => {
  const app = loadCurrentApp();
  const echo = (cost, set) => ({ cost, lv: 25, main: { k: "cr", v: 22 }, subs: [], set });
  app.reset({ growth: { lucilla: {
    echoes: [echo(4)],
    alt: { 1: { echoes: [echo(4), echo(4)], echoSet: { mode: "5", a: "떠오르는 구름" } } },
  } } });
  assert.equal(app.inModes({ lucilla: 0 }, "echoes", "lucilla").length, 1);
  assert.equal(app.inModes({ lucilla: 1 }, "echoes", "lucilla").length, 2);
  // 기본 세트도 모드별 (서리 → 기도의 눈, 에코 → 떠오르는 구름)
  assert.equal(app.inModes({ lucilla: 0 }, "echoSet", "lucilla").a, "소리 없이 내려앉은 기도의 눈");
  assert.equal(app.inModes({ lucilla: 1 }, "echoSet", "lucilla").a, "떠오르는 구름");
  // 에코가 없는 모드는 체험 세팅 기준 스탯으로 계산한다
  app.reset({ growth: { lucilla: { echoes: [echo(4)] } } });
  assert.equal(app.inModes({ lucilla: 1 }, "echoes", "lucilla").length, 0);
});

// 1.4.2: 한 모드에만 에코를 넣으면, 빈 모드(체험 세팅 스탯)가 더 강하게 나와 뽑히던 문제
test("에코를 넣은 모드가 있으면 그 모드들 중에서만 고른다", () => {
  const app = loadCurrentApp();
  const set = "꿈으로 세상을 비추는 마음", sub = [{ k: "cr", v: 3 }, { k: "cd", v: 6 }];
  const echo = (cost, main) => ({ cost, lv: 25, main, subs: sub, set });
  const weak = [echo(4, { k: "cr", v: 22 }), echo(3, { k: "el", v: 30, elem: "electro" }), echo(3, { k: "el", v: 30, elem: "electro" }), echo(1, { k: "atk%", v: 18 }), echo(1, { k: "atk%", v: 18 })];
  const modes = (slots, buff) => app.teamCalc({ slots, buff }).modes;
  const buffs = [null, "general", "negative", "basic", "tune"];
  // 합일에만 에코 → 어느 서킷이든 합일 (빈 전자 모드는 체험 세팅이라 더 강하게 나왔다)
  app.reset({ growth: { hsin: { echoes: weak } } });
  assert.ok(app.inModes({ hsin: 1 }, "charScore", "hsin") > app.inModes({ hsin: 0 }, "charScore", "hsin"));
  for (const buff of buffs) assert.deepEqual(modes(["hsin", "suoming", "lily"], buff), { hsin: 0, lily: 0 }, String(buff));
  // 전자에만 에코 → 전자
  app.reset({ growth: { hsin: { alt: { 1: { echoes: weak } } } } });
  assert.deepEqual(modes(["hsin", "suoming", "lily"], "basic"), { hsin: 1, lily: 0 });
  // 두 모드 다 넣으면 다시 둘 다 비교한다
  app.reset({ growth: { hsin: { echoes: weak, alt: { 1: { echoes: weak } } } } });
  assert.deepEqual(modes(["rover_e", "hsin", "suisui"], "negative"), { hsin: 1 });
  assert.deepEqual(modes(["hsin", "suoming", "lily"], "basic"), { hsin: 0, lily: 0 });
});

test("파티 계산은 조합에 가장 좋은 모드를 고른다", () => {
  const app = loadCurrentApp();
  const modes = (slots, buff = null) => app.teamCalc({ slots, buff }).modes;
  assert.deepEqual(modes(["camellya", "sanhua", "verina"]), {});
  assert.deepEqual(modes(["hiyuki", "lucilla", "suisui"]), { lucilla: 0 });
  assert.deepEqual(modes(["hsin", "suoming", "lily"], "basic"), { hsin: 0, lily: 0 });       // 합일 서킷 → 합일
  assert.deepEqual(modes(["rover_e", "hsin", "suisui"], "negative"), { hsin: 1 });  // 이상 효과 서킷 → 전자
  // 메커니즘 시너지 보너스 때문에 실제 버프를 잃는 모드를 고르지 않는다 (모니에는 조화 파동·조화 밀집 둘 다)
  assert.deepEqual(modes(["aemeath", "lynae", "mornye"]), { aemeath: 0, lynae: 0 });
  assert.deepEqual(modes(["aemeath", "lynae", "mornye"], "negative"), { aemeath: 1, lynae: 0 });
  // 1.6.5: 세트 파티 효과를 전부 넣으면서 연소 모드 데니아의 오색찬란한 거품(다음 캐릭터 용융 피해 +25%)이 반영돼 조화 파동 에이메스 + 연소 데니아가 낫다
  // 1.6.10: 불꽃 모드 에이메스에 Prydwen 불꽃 계산(불꽃 효과 피해 33%)을 넣어, 불꽃 데니아와 함께면 불꽃 모드가 낫다
  assert.deepEqual(modes(["chisa", "aemeath", "denia"], "tune"), { aemeath: 1, denia: 0 });
  // 1.6.10: 서브의 조화도 이탈 종류를 메인 딜러에 맞춘다 — 루크(조화 밀집) + 린네는 조화 밀집, 에이메스(조화 파동) + 안나는 조화 파동
  assert.deepEqual(modes(["luuk", "lynae", "mornye"], "tune"), { lynae: 1 });
  assert.deepEqual(modes(["aemeath", "anna", "mornye"], "tune"), { aemeath: 0, anna: 1 });
  // 메인 딜러가 조화도 대응이 없으면(쇄명 — 합일) 제한하지 않는다
  assert.deepEqual(modes(["suoming", "anna", "mornye"], "tune"), { anna: 0 });
  // 불꽃 효과를 거는 파티원이 없으면 불꽃 모드 에이메스는 불꽃 효과 피해를 잃는다(needs)
  assert.ok(app.teamCalc({ slots: ["aemeath", "lynae", "mornye"], buff: "negative", modes: { aemeath: 1 } }).needs.includes("aemeath"));
});

test("고른 모드가 다른 모드보다 강도가 낮지 않다", () => {
  const app = loadCurrentApp();
  for (const [slots, buff] of [[["aemeath", "lynae", "mornye"], "tune"], [["hsin", "suoming", "lily"], "negative"], [["qingxiao", "denia", "mornye"], "tune"]]) {
    const team = { slots, buff };
    const chosen = app.teamCalc(team).total;
    const ids = slots.filter(id => app.modeIds().includes(id));
    const combos = ids.reduce((all, id) => all.flatMap(m => app.modes(id).map(x => ({ ...m, [id]: x.i }))), [{}]);
    const best = Math.max(...combos.map(m => app.inModes(m, "teamCalcRaw", team)).map(r => r.total / (1 + r.syn / 100)));
    const chosenRaw = app.teamCalc(team);
    assert.ok(chosenRaw.total / (1 + chosenRaw.syn / 100) >= best - 1e-9, slots.join("/"));
    assert.ok(chosen > 0);
  }
});

test("파티 전체 반주 중 본인 제외(noSelf)와 모드별 추천 조합", () => {
  const app = loadCurrentApp();
  const aemeath = app.teamCalc({ slots: ["aemeath", "lynae", "mornye"], buff: null });
  assert.ok(!aemeath.links.some(l => l.from === "aemeath" && l.to === "aemeath"));
  // 조화 파동 모드 에이메스의 반주: 조화 파동 · 이탈을 거는 파티원은 +20%, 아니면 +10%
  assert.ok(aemeath.links.some(l => l.from === "aemeath" && l.to === "lynae" && Math.abs(l.e - 0.2) < 1e-9));
  // 여우의 별자리가 전자 모드면 「합일」 추천 조합으로 보지 않는다
  assert.ok(app.inModes({ hsin: 0, lily: 0 }, "teamCalcRaw", { slots: ["hsin", "suoming", "lily"], buff: null }).syn
    > app.inModes({ hsin: 1, lily: 0 }, "teamCalcRaw", { slots: ["hsin", "suoming", "lily"], buff: null }).syn);
});

// 릴리: 게임 공명 모드는 아니지만 합일 파티 / 에코 파티에 쓰는 에코가 달라 에코 세팅을 2개 둔다(modeKind "echo")
test("릴리는 에코 세팅 2개를 따로 저장하고, 파티에 맞는 세팅을 쓴다", () => {
  const app = loadCurrentApp();
  assert.deepEqual(app.modes("lily").map(m => [m.name, m.short, m.icon]), [["합일 파티", "합일", null], ["에코 파티", "에코", null]]);
  // 반주·메커니즘은 세팅과 상관없이 같다
  assert.deepEqual(app.inModes({ lily: 0 }, "syn", "lily"), app.inModes({ lily: 1 }, "syn", "lily"));
  const set = "추억에 붉게 물든 꽃";
  const echo = (cost, main, subs) => ({ cost, lv: 25, main, subs, set });
  const build = er => [echo(4, { k: "hp%", v: 33 }, er), echo(3, { k: "er", v: 32 }, er), echo(3, { k: "er", v: 32 }, er), echo(1, { k: "hp%", v: 22.8 }, er), echo(1, { k: "hp%", v: 22.8 }, er)];
  const low = build([{ k: "hp%", v: 8.6 }]), high = build([{ k: "er", v: 12.4 }, { k: "hp%", v: 8.6 }]);
  const modes = slots => app.teamCalc({ slots, buff: null }).modes;
  const team = ["hsin", "suoming", "lily"];
  // 넣은 세팅이 없으면 첫 세팅(합일 파티)
  app.reset({});
  assert.equal(modes(team).lily, 0);
  // 에코 파티 세팅에만 에코 → 합일 파티에서는 합일 세팅으로 두고 에코를 빌린다 (1.6.13)
  app.reset({ growth: { lily: { alt: { 1: { echoes: high } } } } });
  assert.equal(app.inModes({ lily: 0 }, "echoes", "lily").length, 0);
  assert.equal(app.inModes({ lily: 1 }, "echoes", "lily").length, 5);
  assert.equal(modes(team).lily, 0);
  assert.deepEqual(app.teamCalc({ slots: team, buff: null }).borrowed, [{ id: "lily", from: 1 }]);
  // 둘 다 넣으면 강도와 상관없이 파티에 맞는 세팅. 합일도 에코도 아닌 파티면 강도가 높은 세팅
  app.reset({ growth: { lily: { echoes: low, alt: { 1: { echoes: high } } } } });
  assert.equal(modes(team).lily, 0);
  assert.equal(modes(["camellya", "sanhua", "lily"]).lily, 1);
  app.reset({ growth: { lily: { echoes: high, alt: { 1: { echoes: low } } } } });
  assert.equal(modes(["sigrika", "qiuyuan", "lily"]).lily, 1);
  assert.equal(modes(["camellya", "sanhua", "lily"]).lily, 0);
  // 파티 칸에서 직접 고른 세팅은 그대로 쓴다
  assert.equal(app.teamCalc({ slots: team, buff: null, modes: { lily: 1 } }).modes.lily, 1);
});

// 1.6.12: 린네 파티 버프 · 체인으로 늘어나는 반주
test("린네의 공명 해방 · 전용 무기 버프를 파티 전원이 받는다", () => {
  const app = loadCurrentApp();
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  const calc = () => app.teamCalc({ slots: ["aemeath", "lynae", "mornye"], buff: null });
  const weapon = r => r.weaponx.filter(x => x.from === "lynae");
  const signature = calc();
  for (const list of [signature.partyx, weapon(signature)]) {
    assert.deepEqual(list.map(x => x.to), ["aemeath", "lynae", "mornye"]);
    list.forEach(x => near(x.e, 0.24 / 1.9));
  }
  // 다른 무기를 끼면 무기 버프만 사라진다
  app.reset({ growth: { lynae: { wid: 21030015 } } });
  const standard = calc();
  assert.equal(weapon(standard).length, 0);
  assert.equal(standard.partyx.length, 3);
});

test("반주 체인 버프는 그 체인부터, 모드에 맞게 더한다", () => {
  const app = loadCurrentApp();
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  const outro = (id, chain, main = "aemeath", modes) => {
    app.reset({ growth: { [id]: { chain } } });
    return app.teamCalc({ slots: [main, id, "mornye"], buff: null, modes }).links.find(x => x.from === id && x.to === main).e;
  };
  const lynae = outro("lynae", 0), anna = outro("anna", 0), concord = outro("anna", 0, "suoming", { anna: 0 });
  near(outro("lynae", 1), lynae);
  near(outro("lynae", 2), lynae + 0.25);
  near(outro("anna", 1), anna);
  near(outro("anna", 2), anna + 0.21);          // 조화 파동: 피의 각성 피해 보너스 +40%
  near(outro("anna", 6), anna + 0.21 + 0.25);
  near(outro("anna", 2, "suoming", { anna: 0 }), concord);   // 조화 유지: 2체인은 조화도 파괴 증폭뿐
  near(outro("anna", 6, "suoming", { anna: 0 }), concord + 0.25);
  // Prydwen 측정 파티의 버프는 0체인 기준이라 파티원 체인을 올려도 바뀌지 않는다
  app.reset(); const base = app.refBuff("aemeath");
  app.reset({ growth: { lynae: { chain: 6 } } }); near(app.refBuff("aemeath"), base);
});

// 1.6.13: 에코를 한 모드 칸에만 넣으면 그 모드가 뽑혀, 메인 딜러의 이탈 종류와 어긋나던 문제 (루크 + 린네가 조화 파동)
const SUB = [{ k: "cr", v: 8.1 }, { k: "cd", v: 16.2 }];
const BUILD = [[4, { k: "cr", v: 22 }], [3, { k: "atk%", v: 30 }], [3, { k: "atk%", v: 30 }], [1, { k: "atk%", v: 18 }], [1, { k: "atk%", v: 18 }]].map(([cost, main]) => ({ cost, lv: 25, main, subs: SUB }));
test("서브는 이탈 종류를 먼저 맞추고, 빈 칸이면 다른 모드 칸의 에코를 빌린다", () => {
  const app = loadCurrentApp(), slots = ["luuk", "lynae", "mornye"], calc = modes => app.teamCalc({ slots, buff: "tune", modes });
  app.reset({ growth: { lynae: { echoes: BUILD, alt: { 1: { echoes: BUILD } } } } });
  const both = calc();
  assert.deepEqual([both.modes, both.borrowed], [{ lynae: 1 }, []]);
  app.reset({ growth: { lynae: { echoes: BUILD } } });
  const borrowed = calc();
  assert.deepEqual([borrowed.modes, borrowed.borrowed], [{ lynae: 1 }, [{ id: "lynae", from: 0 }]]);
  assert.ok(Math.abs(borrowed.total - both.total) < 1e-9); // 같은 에코를 두 칸에 넣은 것과 같다
  assert.equal(calc({ lynae: 1 }).total, borrowed.total);  // 빈 칸의 모드를 직접 골라도 에코를 빌린다
  assert.deepEqual(calc({ lynae: 0 }).modes, { lynae: 0 });
  // 빌리기는 파티 계산에서만: 편집 화면의 빈 칸은 비어 있다
  assert.equal(app.inModes({ lynae: 1 }, "echoes", "lynae").length, 0);
  // 메인 딜러는 지금처럼 에코를 넣은 모드를 지킨다
  app.reset({ growth: { aemeath: { echoes: BUILD }, denia: { echoes: BUILD } } });
  assert.equal(app.teamCalc({ slots: ["aemeath", "denia", "chisa"], buff: "tune" }).modes.aemeath, 0);
});

test("빌린 에코의 기본 세트는 원래 칸의 모드 것을 쓴다", () => {
  const app = loadCurrentApp();
  app.reset({ growth: { anna: { echoes: BUILD } } }); // 조화 유지 칸(핏빛 가시관)
  const r = app.teamCalc({ slots: ["aemeath", "anna", "mornye"], buff: "tune" });
  assert.deepEqual([r.modes.anna, r.borrowed], [1, [{ id: "anna", from: 0 }]]);
  assert.ok(!r.setx.some(x => x.from === "anna")); // 핏빛 가시관은 조화 유지 · 이탈이 있어야 켜진다
});

test("「추억에 붉게 물든 꽃」의 합일 추가 공격력은 합일 공명자가 2명 이상일 때만 켜진다", () => {
  const app = loadCurrentApp();
  const gain = slots => app.teamCalc({ slots, buff: null }).setx.find(x => x.from === "lily" && x.to === slots[0]).e;
  assert.ok(Math.abs(gain(["sigrika", "qiuyuan", "lily"]) - 0.1 * 0.95 / 2) < 1e-9);
  assert.ok(Math.abs(gain(["hsin", "suoming", "lily"]) - (0.1 * 0.95 + 0.15 * 0.9) / 2) < 1e-9);
});
