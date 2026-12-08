function sum(values) {
  let total = 0;
  for (const value of values) total += value;
  return total;
}

function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function groupBy(items, key) {
  const grouped = {};
  for (const item of items) {
    const bucket = String(item[key]);
    if (!grouped[bucket]) grouped[bucket] = [];
    grouped[bucket].push(item);
  }
  return grouped;
}

function titleCase(label) {
  return String(label)
    .split(" ")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(" ");
}

const readings = [
  { room: "lab", temp: 21 },
  { room: "lab", temp: 22 },
  { room: "hall", temp: 19 },
];

console.log(titleCase("weekly readings"), sum([4, 8, 15]), clamp(12, 0, 10));
console.log(groupBy(readings, "room"));
