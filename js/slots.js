// Where labs sit inside chapters: after the section with this id. Tested against the build.
export const LAB_SLOTS = {
  '00': [{ after: '8-kkt-inequalities-and-boundaries', lab: 'kkt', title: 'KKT: ràng buộc nào chặt, multiplier là giá bóng' }],
  '01': [{ after: '4-derive-interpret-and-check-consumer-demand', lab: 'consumer', title: 'Consumer Lab: ngân sách, đường bàng quan, điểm tối ưu' }],
  '02': [{ after: 'short-run-commitments-and-the-long-run-envelope', lab: 'production', title: 'Production: isoquant, isocost, chi phí ngắn và dài hạn' }],
  '03': [
    { after: 'derive-supply-from-a-choice-between-operating-and-closing', lab: 'shutdown', title: 'Shutdown: chi phí chìm, chi phí tránh được và đường cung' },
    { after: 'construct-the-edgeworth-box-and-identify-efficient-trades', lab: 'edgeworth', title: 'Edgeworth box: cân bằng trao đổi và contract curve' },
  ],
  '04': [{ after: 'monopsony-and-the-coal-mine-calculation', lab: 'monopoly', title: 'Thế lực thị trường: độc quyền, hai nhà máy, hai nhóm khách, monopsony' }],
  '06': [{ after: 'tradable-permits-and-the-cost-of-a-cap', lab: 'externality', title: 'Ngoại ứng: thuế Pigou, quota, permit' }],
  '07': [{ after: 'from-a-state-diagram-to-a-demand-curve-for-insurance', lab: 'risk', title: 'Rủi ro: CE, phần bù rủi ro, cầu bảo hiểm' }],
  '05': [
    { after: 'derive-a-mixed-equilibrium', lab: 'games', title: 'Game solver: best response, Nash thuần và hỗn hợp' },
    { after: 'stackelberg-commitment-with-the-same-technology', lab: 'cournot', title: 'Cournot / Stackelberg: đường phản ứng và cân bằng' },
  ],
};
