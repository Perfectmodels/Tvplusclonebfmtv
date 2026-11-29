// Grille communiquée par TV+ Afrique, valable du 16 novembre 2026 au 1er août 2027.
const weekdays = [1, 2, 3, 4, 5, 6];
const entries = [
  { days: weekdays, time: '12:00', end: '15:00', title: "Mid'Info", host: 'Hermann MALAGA', live: true },
  { days: weekdays, time: '17:00', end: '19:00', title: 'Parlons-en', host: 'Mélissa NKOGHE', live: true },
  { days: weekdays, time: '19:50', end: '21:50', title: "120 Minutes d'infos", host: 'Youssouf MBOUMBA', live: true },
  { days: weekdays, time: '22:00', end: '00:00', title: "Restez avec l’actu", host: 'Teddy OBIANG', live: true },
  { days: [6, 7], time: '12:45', end: '13:30', title: 'Le 12’45', host: 'Jessica ONDJOUA épouse MBA et Jean Corneille MANGOUNGOU', live: true },
  { days: [7], time: '15:30', end: '16:30', title: 'Empreinte', host: 'Lidia REGNERY', live: false },
  { days: [7], time: '17:00', end: '18:30', title: 'On vient chez vous', host: 'Gwladys NZIENGUI', live: false },
  { days: [7], time: '19:00', end: '20:00', title: 'SPORT+', host: 'Djermy NGOMA', live: true },
  { days: [7], time: '20:00', end: '23:00', title: 'Le Débat d’Afrique', host: 'Djermy NGOMA', live: true },
];
export const officialSchedule = entries.flatMap(({days, time, end, title, host, live}) =>
  days.map(weekday => ({weekday,time,title,category:`${time} – ${end} · ${live ? 'Direct' : 'Enregistré'} · ${host}`,live})));
