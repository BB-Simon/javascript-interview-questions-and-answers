import { writeFile, readFile } from "node:fs/promises";
const data = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
  { name: "Charlie", age: 35 },
];

// In Browser, you can use localStorage to store data persistently. However, in Node.js, you can use the fs module to read and write files.
// localStorage.setItem("users", JSON.stringify(data));
// const user = JSON.parse(localStorage.getItem("users"));
// console.log(user); // Output: [{ name: "Alice", age: 25 }, { name: "Bob", age: 30 }, { name: "Charlie", age: 35 }]

// In Node.js, you can use the fs module to read and write files.

await writeFile("users.json", JSON.stringify(data, null, 2), "utf-8");

const users = JSON.parse(await readFile("users.json", "utf-8"));

console.log(users); // Output: [{ name: "Alice", age: 25 }, { name: "Bob", age: 30 }, { name: "Charlie", age: 35 }]
