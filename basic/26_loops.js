const user = {
  name: "Simon",
  age: 30,
};

// for (let k in user) {
//   console.log(k);
// }

// console.log(Object.entries(user));
// for (let [key, value] of Object.entries(user)) {
//   console.log(user[key]);
// }

const contacts = new Map();
contacts.set("simon", { name: "Simon", age: 30 });
contacts.set("joe", "Joe");

// console.log(contacts);

for (let [key, value] of contacts) {
  // console.log(`${key}:  ${value}`);
}

const myMap = new Map([
  ["a", 1],
  ["b", 2],
]);

// console.log(myMap);

// This throws an error: objects are not iterable
// const map2 = new Map({ a: 1, b: 2 });
// console.log(map2);

const colors = ["red", "green", "blue", "yellow"];

// for (let color in colors) {
//   console.log(color);
// }
// for (let [i, color] of colors.entries()) {
//   console.log(i, color);
// }

let i = 0;

while (i < 5) {
  if (i === 2) {
    // continue;
    i++;
    continue;
  }

  console.log(i);
  i++;
}

const matrix = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

function findMatix(matrix, target) {
  for (let raw = 0; raw < matrix.length; raw++) {
    for (let col = 0; col < matrix[raw].length; col++) {
      if (matrix[raw][col] === target) {
        return { raw, col };
      }
    }
  }

  return null;
}

// console.log(findMatix(matrix, 10));

const permissions = ["read", "write", "Delete", "create"];

console.log(permissions.some((p) => p === p.toLowerCase()));
console.log(permissions.every((p) => p === p.toLowerCase()));
