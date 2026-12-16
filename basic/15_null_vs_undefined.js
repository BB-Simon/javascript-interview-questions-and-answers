let x;

// console.log(x);

function info(name, age) {
  console.log(`Name: ${name}, Age: ${age}`);
}

// info("John");

const user = {
  name: "John",
};

// console.log(user.email);
const n = [1, 2, 3];
// console.log(n[4]);

function getName(name = "Unknown") {
  console.log(name);
  return name;
}

getName();
getName(undefined);
getName(null);
