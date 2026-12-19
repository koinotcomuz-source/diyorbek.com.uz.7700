const invRange = document.getElementById("invRange");
const invVal = document.getElementById("invVal");
const annualReturn = document.getElementById("annualReturn");
const payback = document.getElementById("payback");

function updateCalc() {
  const val = Number(invRange.value);
  const yearly = val * 0.24;
  const years = (val / yearly).toFixed(1);
  invVal.textContent = "$" + val.toLocaleString("en-US");
  annualReturn.textContent = "$" + Math.round(yearly).toLocaleString("en-US");
  payback.textContent = `~${years} yil`;
}
invRange.addEventListener("input", updateCalc);
updateCalc();

document.getElementById("searchBtn").addEventListener("click", () => {
  const q = document.getElementById("searchInput").value.trim();
  alert(q
    ? `AI Matchmaking: "${q}" bo'yicha Andijondagi 12 ta mos korxona topildi (prototip).`
    : "Iltimos, ishlab chiqarish yo'nalishini kiriting."
  );
});

document.getElementById("openDemoBtn").addEventListener("click", () => {
  alert("ANDIJAN NEXUS Investor Portali (Demo rejimi).");
});
