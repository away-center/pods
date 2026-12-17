document.querySelectorAll('[data-unified-form]').forEach(form => {
  window.podsEnquiry.bind(form, {context: {page: 'contact'}});
});
