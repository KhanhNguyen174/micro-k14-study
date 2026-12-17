// Where labs sit inside chapters: after the section with this id. Tested against the build.
export const LAB_SLOTS = {
  '00': [{ after: '8-what-if-the-shop-allows-only-ten-loaves', lab: 'kkt', title: 'KKT: ràng buộc nào chặt, multiplier là giá bóng' }],
  '01': [{ after: '5-what-if-the-best-purchase-is-at-an-edge', lab: 'consumer', title: 'Consumer Lab: ngân sách, đường bàng quan, điểm tối ưu' }],
  '02': [{ after: '8-what-does-the-workshop-save-if-it-can-resize-its-machines', lab: 'production', title: 'Production: isoquant, isocost, chi phí ngắn và dài hạn' }],
  '03': [
    { after: '2-why-open-a-bakery-that-will-lose-money-today', lab: 'shutdown', title: 'Shutdown: chi phí chìm, chi phí tránh được và đường cung' },
    { after: '7-when-have-the-neighbors-exhausted-their-gains-from-trade', lab: 'edgeworth', title: 'Edgeworth box: cân bằng trao đổi và contract curve' },
  ],
  '04': [{ after: '7-how-many-people-will-the-town-s-mine-hire', lab: 'monopoly', title: 'Thế lực thị trường: độc quyền, hai nhà máy, hai nhóm khách, monopsony' }],
  '06': [{ after: '4-should-the-town-set-a-pollution-limit-or-put-a-price-on-ea', lab: 'externality', title: 'Ngoại ứng: thuế Pigou, quota, permit' }],
  '07': [{ after: '6-how-much-accident-insurance-is-worth-buying', lab: 'risk', title: 'Rủi ro: CE, phần bù rủi ro, cầu bảo hiểm' }],
  '05': [
    { after: '3-when-does-being-unpredictable-pay', lab: 'games', title: 'Game solver: best response, Nash thuần và hỗn hợp' },
    { after: '7-is-it-worth-committing-to-a-large-order-before-the-rival-d', lab: 'cournot', title: 'Cournot / Stackelberg: đường phản ứng và cân bằng' },
  ],
};
