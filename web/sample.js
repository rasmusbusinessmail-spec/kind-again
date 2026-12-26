// An invented shelter with 240 invented donors. No phone numbers, so nobody real can be messaged by mistake.
window.KIND_SAMPLE = function (now) {
  let s = 7; const r = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
  const A = 'Aisyah Ahmad Amirah Arjun Azlan Chong Daniel Devi Farah Faizal Grace Hafiz Hui Ibrahim Jason Kavitha Kumar Li Mei Michelle Nadia Nurul Priya Rahim Rajesh Siti Suresh Tan Wei Xin Yusof Zainab'.split(' '), B = 'Abdullah Chan Cheah Goh Hassan Ismail Krishnan Lee Lim Loh Menon Nair Ng Omar Ong Pillai Rahman Raj Salleh Tan Teoh Wong Yap Yeoh Zakaria'.split(' ');
  const rows = [['Name', 'Date', 'Amount']], used = new Set();
  while (used.size < 240) {
    const name = `${A[r() * A.length | 0]} ${B[r() * B.length | 0]}`; if (used.has(name)) continue; used.add(name);
    const usual = [10, 20, 30, 30, 50, 50, 50, 100, 100, 200][r() * 10 | 0], n = 1 + Math.floor(Math.pow(r(), 3) * 14); let t = now - (5 + Math.pow(r(), 1.4) * 1100) * 864e5;
    for (let i = 0; i < n; i++) { rows.push([name, new Date(t).toISOString().slice(0, 10), 'RM ' + Math.max(5, Math.round(usual * (.5 + r() * .8) / 5) * 5)]); t -= (25 + r() * 200) * 864e5; }
  }
  return { csv: rows.map(x => x.join(',')).join('\n'), appeal: { shelter: 'Rumah Kasih Shelter', animal: 'Bruno', kind: 'dog', goal: 1800, lang: 'en', sponsor: 'Kedai Haiwan Suria', pot: 900,
    story: 'Bruno came in with a broken front leg after a car hit him. The vet can repair it on Friday. RM1,800 pays for the operation, two nights at the clinic and his medicine.' },
    lines: ['Help us save Bruno', 'Bruno urgently needs money for an operation', 'A stranger carried Bruno to our gate. This is what the vet found.'] };
};
