// Names people go by until the reveal. Chosen at random per quest, so a name
// says nothing about the person and can't be followed from one quest to another.
const COLORS = [
  "Amber",
  "Ashen",
  "Azure",
  "Bronze",
  "Cedar",
  "Cobalt",
  "Copper",
  "Coral",
  "Dusky",
  "Golden",
  "Hazel",
  "Indigo",
  "Ivory",
  "Jade",
  "Lilac",
  "Marble",
  "Mossy",
  "Ochre",
  "Olive",
  "Pearl",
  "Russet",
  "Sable",
  "Silver",
  "Violet",
];
const BIRDS = [
  "Avocet",
  "Bittern",
  "Bunting",
  "Crane",
  "Curlew",
  "Dipper",
  "Egret",
  "Falcon",
  "Finch",
  "Grebe",
  "Heron",
  "Ibis",
  "Kestrel",
  "Lark",
  "Linnet",
  "Martin",
  "Oriole",
  "Osprey",
  "Plover",
  "Puffin",
  "Robin",
  "Sparrow",
  "Starling",
  "Swift",
  "Teal",
  "Thrush",
  "Warbler",
  "Wren",
];

/** Two names that share neither a color nor a bird, so they're easy to tell apart. */
export function pickAliases(
  random: () => number = Math.random,
): [string, string] {
  const two = (from: string[]): [string, string] => {
    const first = Math.floor(random() * from.length);
    const second =
      (first + 1 + Math.floor(random() * (from.length - 1))) % from.length;
    return [from[first] as string, from[second] as string];
  };
  const colors = two(COLORS);
  const birds = two(BIRDS);
  return [`${colors[0]} ${birds[0]}`, `${colors[1]} ${birds[1]}`];
}
