function getUser(id, cb) {
  setTimeout(() => {
    if (id <= 0) return cb(new Error("User not found"));
    cb(null, {
      id,
      name: "John Doe",
    });
  }, 0);
}
function getOrder(userId, cb) {
  setTimeout(() => {
    cb(null, {
      orderId: 123,
      total: 120,
    });
  }, 0);
}
function getInvoice(orderId, cb) {
  setTimeout(() => {
    cb(null, {
      orderId: 123,
      pdf: `invoice-${orderId}.pdf`,
    });
  }, 0);
}

getUser(1, (userErr, user) => {
  console.log(user);
  if (userErr) return console.log(userErr.message);
  getOrder(user.id, (orderErr, order) => {
    console.log(order);
    if (orderErr) return console.log(orderErr.message);
    getInvoice(order.orderId, (invoiceErr, invoice) => {
      console.log(invoice);
      if (invoiceErr) return console.log(invoiceErr.message);
      console.log(invoice.pdf);
    });
  });
});
