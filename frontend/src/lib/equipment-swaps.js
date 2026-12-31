// Each row pairs dumbbell variations with machines for the same movement.
// The first machine in a row is the primary choice. Never infer a match from muscle alone.
const pairs = [
  [['0289'], ['0577', '10671', '0748']], // flat chest press
  [['0314'], ['1299', '10669', '0757']], // incline chest press
  [['0301'], ['1300', '0753']], // decline chest press
  [['0308'], ['1030', '0596', '0185', '0227']], // chest fly
  [['0319'], ['5843', '0171']], // incline fly
  [['0302'], ['0158']], // decline fly
  [['0405'], ['1454', '0603', '0765', '0219']], // shoulder press
  [['0404'], ['2962']], // neutral-grip shoulder press
  [['0334'], ['0584', '8847', '0178']], // lateral raise
  [['0310', '0392'], ['0162']], // front raise
  [['0383', '0348'], ['0602', '0601', '0154']], // reverse fly
  [['0406'], ['0604', '0767']], // shrug
  [['9698', '5661', '0327'], ['10646', '1194', '1318', '1350', '0861']], // supported row
  [['0293'], ['1359', '3859']], // bent-over row
  [['0292', '2393'], ['1313']], // unilateral row
  [['0437'], ['0775', '0246']], // upright row
  [['0433'], ['2285', '4180']], // pullover
  [['0294'], ['4336']], // curl
  [['0313'], ['0166', '1615']], // hammer curl
  [['0318'], ['5703']], // incline curl
  [['0402', '0428'], ['0592']], // preacher curl
  [['2188', '0430'], ['0194']], // overhead extension
  [['0351'], ['0607']], // triceps extension
  [['2290'], ['10328', '0768']], // rear-foot elevated split squat
  [['0413', '1760'], ['1039', '0770', '5516', '0739']], // squat / leg press
  [['2966'], ['1595', '3349']], // front squat
  [['1459'], ['6552']], // Romanian deadlift
  [['0300'], ['0578', '0752', '0157']], // conventional deadlift
  [['4742'], ['2146', '3110']], // hip thrust
  [['6161', '4292'], ['0586', '0599']], // hamstring curl
  [['1379'], ['0594', '4370']], // seated calf raise
  [['0417'], ['0605', '0773']], // standing calf raise
  [['4248'], ['0175', '1452']], // loaded crunch
]

const byId = new Map()
for (const [dumbbells, machines] of pairs) {
  for (const id of dumbbells) byId.set(id, machines)
  for (const id of machines) byId.set(id, dumbbells)
}

export const equipmentAlternatives = id => byId.get(id) || []
