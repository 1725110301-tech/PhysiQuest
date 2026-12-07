/* Interacciones pequeñas de las pantallas internas: copiar códigos y filtrar tarjetas. */
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-copiar]').forEach(function (boton) {
    boton.addEventListener('click', function () {
      var texto = boton.getAttribute('data-copiar');
      var original = boton.textContent;
      var listo = function () {
        boton.classList.add('is-copied');
        boton.textContent = '✓ Copiado';
        setTimeout(function () { boton.classList.remove('is-copied'); boton.textContent = original; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(listo, function () {});
      }
    });
  });

  document.querySelectorAll('[data-filtros]').forEach(function (grupo) {
    var destino = document.querySelector(grupo.getAttribute('data-filtros'));
    if (!destino) return;
    grupo.querySelectorAll('button[data-filtro]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        var filtro = boton.getAttribute('data-filtro');
        grupo.querySelectorAll('button').forEach(function (b) {
          b.classList.toggle('is-active', b === boton);
          b.setAttribute('aria-pressed', b === boton ? 'true' : 'false');
        });
        destino.querySelectorAll('[data-estado]').forEach(function (item) {
          item.hidden = filtro !== 'todos' && item.getAttribute('data-estado').split(' ').indexOf(filtro) === -1;
        });
      });
    });
  });
});
