export function downloadInvoice(invoiceHtml, orderNumber) {
  const url = URL.createObjectURL(new Blob([invoiceHtml], { type: 'text/html;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `foodie-${orderNumber}-invoice.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
