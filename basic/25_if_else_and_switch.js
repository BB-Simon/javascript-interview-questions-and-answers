function getDiscount(unit) {
  let discount = 0;

  switch (unit) {
    case "gold":
      discount = 20;
      break;
    case "silver":
      discount = 10;
      break;
    default:
      discount = 0;
  }

  return discount;
}

console.log(getDiscount("gold")); // 20
