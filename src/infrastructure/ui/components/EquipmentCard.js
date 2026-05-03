/**
 * Componente de tarjeta de equipo para el dashboard.
 */
export class EquipmentCard {
  static render(equipment, onClick) {
    const card = document.createElement("div");
    card.className = "equipment-card";
    card.addEventListener("click", () => onClick(equipment.equipmentId.value));

    const coverUrl = equipment.files.cover
      ? `https://drive.google.com/thumbnail?id=${equipment.files.cover.id}&sz=w400`
      : null;

    const isHidden = equipment.isPublished === false;
    if (isHidden) card.classList.add("equipment-card--hidden");

    card.innerHTML = `
      <div class="equipment-card__image">
        ${coverUrl
          ? `<img src="${coverUrl}" alt="${equipment.name}" loading="lazy">`
          : `<div class="equipment-card__placeholder">
               <span>Sin imagen</span>
             </div>`
        }
        ${isHidden ? `<div class="equipment-card__hidden-badge">Oculto</div>` : ""}
      </div>
      <div class="equipment-card__body">
        <span class="equipment-card__id">${equipment.equipmentId.toString()}</span>
        <h3 class="equipment-card__name">${equipment.name}</h3>
        <p class="equipment-card__brand">${equipment.brandModel}</p>
        <p class="equipment-card__location">
          <span class="equipment-card__location-icon">&#128205;</span>
          ${equipment.location}
        </p>
      </div>
    `;

    return card;
  }
}
