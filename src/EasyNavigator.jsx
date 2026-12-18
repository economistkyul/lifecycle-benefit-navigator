import { useState, useMemo } from "react";
import { BENEFITS, Y27, Y27_SRC, MEDIAN_BASE, INCOME_LEVELS, PORTAL } from "./LifecycleBenefitNavigator.jsx";

/* 수혜자 눈높이 쉬운 화면: 처음 버전처럼 여러 상황을 함께 고르고(배타 아님), 소득은 기준중위소득 구간으로 정확히 고른다 */

const SIT_MAIN = [
  { group: "가족", items: [["자녀 양육", "👶 아이를 키워요"], ["임신 중", "🤰 임신 중이에요"], ["한부모", "👨‍👧 한부모 가정이에요"]] },
  { group: "일·배움", items: [["대학(원) 재학", "🎒 대학(원)생이에요"], ["재직 중", "💼 일하고 있어요"], ["구직 중", "🔍 일을 찾고 있어요"]] },
  { group: "집", items: [["무주택", "🏠 내 집이 없어요"], ["전세사기 피해", "🧾 전세사기 피해를 입었어요"]] },
];
const SIT_MORE = [
  { group: "하는 일", items: [["농업인", "🌾 농업인"], ["어업인", "🐟 어업인"], ["임업인", "🌲 임업인"], ["예술인", "🎨 예술인"]] },
  { group: "특별한 상황", items: [["자립준비청년(보호종료)", "자립준비청년"], ["북한이탈주민", "북한이탈주민"], ["다문화가족", "다문화가족"], ["재외동포", "재외동포"], ["이산가족", "이산가족"], ["출소(예정)자", "출소(예정)자"], ["범죄 피해자", "범죄 피해자"]] },
];
const ONE_OF = [
  { key: "dis", title: "장애", opts: [["none", "해당 없음"], ["mild", "♿ 심하지 않은 장애"], ["severe", "♿ 심한 장애"]] },
  { key: "vet", title: "국가유공자", opts: [["none", "해당 없음"], ["self", "🎖️ 본인"], ["family", "🎖️ 유족·가족"]] },
  { key: "mil", title: "군 복무", opts: [["none", "해당 없음"], ["enlisted", "🪖 병 복무 중"], ["officer", "간부(직업군인)"], ["reserve", "예비군"]] },
  { key: "region", title: "사는 곳", opts: [["metro", "수도권"], ["nonmetro", "비수도권"], ["shrink", "인구감소지역"]] },
];
const GROUPS = [
  { v: ["cash"], icon: "💰", title: "돈으로 받아요" },
  { v: ["voucher"], icon: "🎟️", title: "이용권·바우처로 받아요" },
  { v: ["service", "grant"], icon: "🤝", title: "서비스로 도와줘요" },
  { v: ["loan"], icon: "🏦", title: "낮은 이자로 빌려요" },
];
const INK = "#1F2A37";

/* 처음 버전(전체 화면)과 같은 판정 규칙. 자녀가 없으면 자녀 나이 기준 사업은 뺀다 */
export function matchEasy(p) {
  const tags = [...p.tags];
  if (p.kids >= 1 && !tags.includes("자녀 양육")) tags.push("자녀 양육");
  if (p.kids >= 2 && !tags.includes("다자녀")) tags.push("다자녀");
  const rank = INCOME_LEVELS.find((l) => l.id === p.income).rank;
  return BENEFITS.filter((b) => {
    if ((b.audience || "personal") !== "personal") return false;
    if (p.income !== "unknown" && rank > b.incomeCap) return false;
    if (b.gender && b.gender !== p.gender) return false;
    if (b.disability) {
      if (p.dis === "none") return false;
      if (b.disability !== "any" && b.disability !== p.dis) return false;
    }
    if (b.regionReq === "shrink" && p.region !== "shrink") return false;
    if (b.regionReq === "nonmetro" && p.region === "metro") return false;
    if (b.mil) {
      if (p.mil === "none") return false;
      if (b.mil === "any") { if (p.mil === "reserve") return false; }
      else if (b.mil !== p.mil) return false;
    }
    if (b.vet) {
      if (p.vet === "none") return false;
      if (b.vet !== "any" && b.vet !== p.vet) return false;
    }
    if (b.reqTags && !b.reqTags.every((t) => tags.includes(t))) return false;
    if (b.anyTags && !b.anyTags.some((t) => tags.includes(t))) return false;
    if (b.ageTarget === "child") return p.kids > 0 && p.kidAge >= b.ageMin && p.kidAge <= b.ageMax;
    return p.age >= b.ageMin && p.age <= b.ageMax;
  });
}

/* 누구나 필요할 때 쓰는 혜택(조건 없이 열려 있거나, 사고·위기가 생겨야 받는 것)은 접어 둔다 */
const isGeneral = (b) => !b.reqTags && !b.anyTags && !b.vet && !b.disability && !b.gender && !b.mil && b.ageTarget !== "child" &&
  (b.conditional || (b.incomeCap >= 5 && b.ageMin <= 20 && b.ageMax >= 64));

export default function EasyNavigator({ onFull }) {
  const [age, setAge] = useState(35);
  const [gender, setGender] = useState("F");
  const [tags, setTags] = useState([]);
  const [one, setOne] = useState({ dis: "none", vet: "none", mil: "none", region: "metro" });
  const [more, setMore] = useState(false);
  const [fam, setFam] = useState(null);
  const [kids, setKids] = useState(1);
  const [kidAge, setKidAge] = useState(3);
  const [money, setMoney] = useState(null);
  const [open, setOpen] = useState(null);
  const [showGeneral, setShowGeneral] = useState(false);

  const parent = tags.includes("자녀 양육");
  const ready = fam && money;
  const hh = fam || 1;
  const base = MEDIAN_BASE[hh - 1];
  const toggle = (t) => setTags((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));
  const pickKids = (n) => { setKids(n); if (fam && fam < n + 1) setFam(Math.min(5, n + 1)); };

  const result = useMemo(() => {
    if (!ready) return null;
    const list = matchEasy({ age, gender, tags: tags.filter((t) => t !== "자녀 양육"), kids: parent ? kids : 0, kidAge, income: money, ...one });
    const mine = list.filter((b) => !isGeneral(b));
    const general = list.filter((b) => isGeneral(b));
    const new27 = list.filter((b) => Y27[b.id]);
    const cashN = mine.filter((b) => b.vtype === "cash" || b.vtype === "voucher").length;
    return { list, mine, general, new27, cashN };
  }, [ready, age, gender, tags, one, fam, kids, kidAge, money, parent]);

  const chip = (on) => ({
    border: on ? `2px solid ${INK}` : "1px solid #D5DCE3", background: on ? INK : "#fff", color: on ? "#fff" : INK,
    borderRadius: 16, padding: "13px 14px", fontSize: 16, fontWeight: 700, cursor: "pointer", textAlign: "left",
  });
  const pill = (on) => ({
    border: on ? `2px solid ${INK}` : "1px solid #D5DCE3", background: on ? "#E8EEF4" : "#fff", color: INK,
    borderRadius: 999, padding: "9px 14px", fontSize: 15, fontWeight: on ? 800 : 500, cursor: "pointer",
  });
  const sub = { fontSize: 13, color: "#7A8794", fontWeight: 800, letterSpacing: 0.5, margin: "14px 0 7px" };
  const incomeRows = [
    { id: "basic", label: "기초생활수급자예요", note: "생계·의료·주거·교육급여 중 하나라도 받고 있음" },
    { id: "nearPoor", label: "차상위계층이에요", note: "차상위 확인서를 받았음" },
    { id: "mid50", label: `월 ${Math.round(base * 0.5).toLocaleString()}만원 이하`, note: "기준중위소득 50% 이하" },
    { id: "mid100", label: `월 ${Math.round(base * 1.0).toLocaleString()}만원 이하`, note: "기준중위소득 100% 이하" },
    { id: "mid150", label: `월 ${Math.round(base * 1.5).toLocaleString()}만원 이하`, note: "기준중위소득 150% 이하" },
    { id: "above", label: `월 ${Math.round(base * 1.5).toLocaleString()}만원보다 많아요`, note: "기준중위소득 150% 초과" },
    { id: "unknown", label: "잘 모르겠어요", note: "소득 기준이 있는 혜택은 '확인 필요'로 보여 줘요" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#F5F7FA", color: INK, fontFamily: "'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif" }}>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "28px 18px 80px" }}>
        <div style={{ display: "inline-block", fontSize: 13, fontWeight: 800, color: "#B4532A", background: "#FDEDE5", padding: "5px 12px", borderRadius: 999 }}>
          2027년 예산 반영 · 국회 확정 2026.12.2
        </div>
        <h1 style={{ fontSize: 32, lineHeight: 1.3, margin: "12px 0 6px", fontWeight: 900 }}>나에게 맞는 정부 혜택,<br />세 단계로 골라 보세요</h1>
        <p style={{ fontSize: 16, color: "#5A6876", margin: "0 0 24px" }}>해당하는 상황은 모두 눌러 주세요. 아이를 키우는 청년처럼 여러 개를 함께 고를 수 있어요.</p>

        <Step n="1" title="나는">
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 16 }}>
            <span style={{ fontWeight: 700 }}>나이</span>
            <input type="range" min={15} max={100} value={age} onChange={(e) => setAge(+e.target.value)} style={{ flex: 1 }} />
            <span style={{ fontWeight: 900, fontSize: 20, width: 56, textAlign: "right" }}>{age}세</span>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            {[["F", "여성"], ["M", "남성"]].map(([g, l]) => <button key={g} style={pill(gender === g)} onClick={() => setGender(g)}>{l}</button>)}
          </div>
          <div style={{ marginTop: 6, fontSize: 15, fontWeight: 700 }}>지금 내 상황 <span style={{ fontWeight: 400, color: "#7A8794" }}>(여러 개 고를 수 있어요)</span></div>
          {SIT_MAIN.map((g) => (
            <div key={g.group}>
              <div style={sub}>{g.group}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
                {g.items.map(([t, l]) => <button key={t} style={chip(tags.includes(t))} onClick={() => toggle(t)}>{l}</button>)}
              </div>
            </div>
          ))}
          <button onClick={() => setMore(!more)} style={{ marginTop: 14, background: "none", border: "none", padding: 0, fontSize: 15, fontWeight: 800, color: "#3E6A9E", cursor: "pointer" }}>
            장애·국가유공자·군 복무·사는 곳 등 더 고르기 {more ? "▲" : "▼"}
          </button>
          {more && (
            <div>
              {ONE_OF.map((o) => (
                <div key={o.key}>
                  <div style={sub}>{o.title}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {o.opts.map(([v, l]) => <button key={v} style={pill(one[o.key] === v)} onClick={() => setOne({ ...one, [o.key]: v })}>{l}</button>)}
                  </div>
                </div>
              ))}
              {SIT_MORE.map((g) => (
                <div key={g.group}>
                  <div style={sub}>{g.group}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {g.items.map(([t, l]) => <button key={t} style={pill(tags.includes(t))} onClick={() => toggle(t)}>{l}</button>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Step>

        <Step n="2" title="함께 사는 가족은 (나 포함)">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} style={{ ...chip(fam === n), textAlign: "center", padding: "14px 4px" }} onClick={() => setFam(n)}>{n === 5 ? "5명+" : `${n}명`}</button>
            ))}
          </div>
          {parent && (
            <div>
              <div style={sub}>자녀 수</div>
              <div style={{ display: "flex", gap: 8 }}>
                {[1, 2, 3, 4].map((n) => <button key={n} style={pill(kids === n)} onClick={() => pickKids(n)}>{n === 4 ? "4명+" : `${n}명`}</button>)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 15, marginTop: 12 }}>
                <span style={{ fontWeight: 700 }}>막내 나이</span>
                <input type="range" min={0} max={18} value={kidAge} onChange={(e) => setKidAge(+e.target.value)} style={{ flex: 1 }} />
                <span style={{ fontWeight: 900, fontSize: 18, width: 56, textAlign: "right" }}>{kidAge === 0 ? "1살 미만" : `${kidAge}세`}</span>
              </div>
              {fam && fam < kids + 1 && <div style={{ fontSize: 13, color: "#B4532A", marginTop: 6 }}>가족 수가 자녀 수보다 적어요. 가족 수를 확인해 주세요.</div>}
            </div>
          )}
        </Step>

        {fam && (
          <Step n="3" title="한 달 가구 소득은">
            <div style={{ fontSize: 14, color: "#5A6876", margin: "-4px 0 10px" }}>함께 사는 가족 {hh === 5 ? "5명 이상" : `${hh}명`}의 월 소득을 모두 더한 금액이에요(세금 떼기 전). 2027년 기준중위소득 기준이에요.</div>
            <div style={{ display: "grid", gap: 8 }}>
              {incomeRows.map((m) => (
                <button key={m.id} style={chip(money === m.id)} onClick={() => setMoney(m.id)}>
                  {m.label}
                  <div style={{ fontSize: 13, fontWeight: 500, opacity: 0.75, marginTop: 3 }}>{m.note}</div>
                </button>
              ))}
            </div>
          </Step>
        )}

        {result && (
          <section style={{ marginTop: 26 }}>
            <div style={{ background: INK, color: "#fff", borderRadius: 22, padding: "22px 22px 20px" }}>
              <div style={{ fontSize: 15, opacity: 0.8 }}>내 상황에 맞는 혜택</div>
              <div style={{ fontSize: 40, fontWeight: 900, lineHeight: 1.2 }}>{result.mine.length}가지</div>
              {result.cashN > 0 && <div style={{ fontSize: 17, marginTop: 6 }}>이 중 <b style={{ color: "#FFC48A", fontSize: 22 }}>{result.cashN}가지</b>는 돈이나 이용권으로 받아요</div>}
              {result.new27.length > 0 && <div style={{ marginTop: 10, fontSize: 15, background: "rgba(255,255,255,.12)", display: "inline-block", padding: "5px 12px", borderRadius: 999 }}>✨ 이 중 {result.new27.length}가지는 2027년에 달라져요</div>}
            </div>

            {GROUPS.map((g) => {
              const items = result.mine.filter((b) => g.v.includes(b.vtype)).sort((a, b) => (Y27[b.id] ? 1 : 0) - (Y27[a.id] ? 1 : 0) || b.valMax - a.valMax);
              if (!items.length) return null;
              return (
                <div key={g.title} style={{ marginTop: 22 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 900, margin: "0 0 10px" }}>{g.icon} {g.title} <span style={{ color: "#7A8794", fontWeight: 600 }}>{items.length}</span></h2>
                  <div style={{ display: "grid", gap: 10 }}>
                    {items.map((b) => {
                      const y = Y27[b.id];
                      const isOpen = open === b.id;
                      return (
                        <div key={b.id} onClick={() => setOpen(isOpen ? null : b.id)} style={{ background: "#fff", borderRadius: 18, padding: "16px 18px", cursor: "pointer", boxShadow: "0 1px 3px rgba(31,42,55,.08)", borderLeft: y ? "6px solid #E0743D" : "6px solid transparent" }}>
                          {y && <div style={{ fontSize: 13, fontWeight: 800, color: "#B4532A", marginBottom: 4 }}>✨ 2027년 {y.kind}</div>}
                          <div style={{ fontSize: 18, fontWeight: 800 }}>{b.name}</div>
                          <div style={{ fontSize: 17, fontWeight: 800, color: "#2E7D5B", marginTop: 4 }}>{b.amount}</div>
                          {money === "unknown" && b.incomeCap < 5 && <div style={{ fontSize: 13, color: "#9A6B00", marginTop: 4, fontWeight: 700 }}>확인 필요: 소득 기준({INCOME_LEVELS.find((l) => l.rank === b.incomeCap && l.id !== "unknown").label})이 있어요</div>}
                          {y && <div style={{ fontSize: 15, color: "#8A3F1E", marginTop: 6, lineHeight: 1.5 }}>{y.text}</div>}
                          {isOpen && (
                            <div style={{ marginTop: 10, fontSize: 15, color: "#4A5866", lineHeight: 1.6 }}>
                              <div>{b.desc}</div>
                              {y && <div style={{ fontSize: 13, marginTop: 6 }}>출처: {y.src.map((k, i) => (<span key={k}>{i > 0 && " · "}<a href={Y27_SRC[k].url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: "#7A8794" }}>{Y27_SRC[k].label}</a></span>))}</div>}
                              <div style={{ fontSize: 13, color: "#7A8794", marginTop: 4 }}>{b.ministry} · 예산 {b.budget}</div>
                            </div>
                          )}
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
                            <span style={{ fontSize: 13, color: "#7A8794" }}>{isOpen ? "접기 ▲" : "자세히 ▼"}</span>
                            {PORTAL[b.portal] && (
                              <a href={PORTAL[b.portal]} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                                style={{ fontSize: 15, fontWeight: 800, color: "#fff", background: INK, padding: "8px 14px", borderRadius: 999, textDecoration: "none" }}>{b.portal}에서 신청 →</a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {result.general.length > 0 && (
              <div style={{ marginTop: 22, background: "#fff", borderRadius: 18, padding: "14px 18px" }}>
                <button onClick={() => setShowGeneral(!showGeneral)} style={{ background: "none", border: "none", padding: 0, fontSize: 17, fontWeight: 800, color: INK, cursor: "pointer" }}>
                  📌 누구나 필요할 때 쓰는 혜택 {result.general.length}가지 {showGeneral ? "▲" : "▼"}
                </button>
                {showGeneral && (
                  <div style={{ marginTop: 8 }}>
                    {result.general.map((b) => (
                      <div key={b.id} style={{ padding: "9px 0", borderTop: "1px solid #EEF1F4", fontSize: 15 }}>
                        <b>{b.name}</b> <span style={{ color: "#5A6876" }}>· {b.amount}</span>
                        {Y27[b.id] && <div style={{ fontSize: 13, color: "#8A3F1E", marginTop: 2 }}>✨ 2027년: {Y27[b.id].text}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {result.mine.length === 0 && <div style={{ background: "#fff", borderRadius: 18, padding: 18, marginTop: 14, fontSize: 16 }}>지금 고른 조건에 딱 맞는 혜택은 찾지 못했어요. 위에서 상황을 더 골라 보세요.</div>}
          </section>
        )}

        <div style={{ marginTop: 30, fontSize: 13, color: "#7A8794", lineHeight: 1.7 }}>
          받을 수 있는지 최종 판단은 신청한 기관이 해요. 이 화면은 안내용이에요. 금액은 1년 기준 최대치이며 사업별 예산액은 2026년 열린재정 기준이에요.
          {" "}<button onClick={onFull} style={{ background: "none", border: "none", color: INK, fontWeight: 800, textDecoration: "underline", cursor: "pointer", fontSize: 13, padding: 0 }}>자세히 고르기(전체 조건·사업주용) →</button>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, children }) {
  return (
    <section style={{ background: "#fff", borderRadius: 22, padding: "18px 18px 20px", marginBottom: 14, boxShadow: "0 1px 3px rgba(31,42,55,.06)" }}>
      <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 12 }}>
        <span style={{ display: "inline-block", width: 28, height: 28, lineHeight: "28px", textAlign: "center", borderRadius: 999, background: INK, color: "#fff", fontSize: 15, marginRight: 8 }}>{n}</span>{title}
      </div>
      {children}
    </section>
  );
}
