// Every lab: id, chapter, labels, and a lazy loader for its mount function.
// A lab without `load` is listed as "sắp có".
export const LABS = [
  { id: 'consumer', ch: 1, title: 'Consumer Lab', d: 'Ngân sách, đường bàng quan, cap, tách Hicks/Slutsky, đường cầu', load: () => import('./consumer.js').then((m) => m.mountConsumerLab) },
  { id: 'games', ch: 5, title: 'Game solver', d: 'Best response, Nash thuần và hỗn hợp, 2×2 và 3×3', load: () => import('./games.js').then((m) => m.mountGamesLab) },
  { id: 'cournot', ch: 5, title: 'Cournot / Stackelberg', d: 'Đường phản ứng, cân bằng, so sánh bốn cấu trúc thị trường', load: () => import('./cournot.js').then((m) => m.mountCournotLab) },
  { id: 'edgeworth', ch: 3, title: 'Edgeworth box', d: 'Kéo endowment: giá cân bằng, phân bổ, contract curve, kiểm thị trường thông', load: () => import('./edgeworth.js').then((m) => m.mountEdgeworthLab) },
  { id: 'shutdown', ch: 3, title: 'Shutdown', d: 'Chi phí chìm và tránh được, đường cung, ngưỡng giá đóng cửa', load: () => import('./shutdown.js').then((m) => m.mountShutdownLab) },
  { id: 'production', ch: 2, title: 'Production', d: 'Isoquant, isocost, chi phí ngắn hạn và dài hạn, MC qua đáy AC', load: () => import('./production.js').then((m) => m.mountProductionLab) },
  { id: 'monopoly', ch: 4, title: 'Monopoly', d: 'MR, MC, DWL, thuế, hai nhà máy, hai nhóm khách, monopsony', load: () => import('./monopoly.js').then((m) => m.mountMonopolyLab) },
  { id: 'externality', ch: 6, title: 'Externality', d: 'Thuế Pigou, quota và giá bóng, thị trường permit, hàng hoá công cộng', load: () => import('./externality.js').then((m) => m.mountExternalityLab) },
  { id: 'risk', ch: 7, title: 'Risk', d: 'EU, CE, RP, Arrow–Pratt, cầu bảo hiểm', load: () => import('./risk.js').then((m) => m.mountRiskLab) },
  { id: 'kkt', ch: 0, title: 'KKT', d: 'Ràng buộc chặt hay lỏng, multiplier là giá bóng', load: () => import('./kkt.js').then((m) => m.mountKktLab) },
];

export const labById = (id) => LABS.find((l) => l.id === id);
