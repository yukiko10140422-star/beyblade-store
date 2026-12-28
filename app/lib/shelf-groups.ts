// Keep the same groups in the drawer, dropdowns and links between related shelves.
const groups: {label: string; links: [string, string][]}[] = [
  {label: 'Beyblades', links: [
    ['beyblade-x', 'Beyblade X'], ['single-beys', 'Single Beys'],
    ['starters', 'Starters'], ['boosters', 'Boosters'],
    ['random-boosters', 'Random Boosters'], ['beyblade-sets-bundles', 'Sets & Bundles'],
  ]},
  {label: 'Parts', links: [
    ['beyblade-x-blades', 'Blades'], ['beyblade-x-ratchets', 'Ratchets'],
    ['beyblade-x-bits', 'Bits'], ['parts-accessories', 'Parts & Accessories'],
  ]},
  {label: 'Equipment', links: [
    ['launchers-accessories', 'Launchers & Grips'], ['stadiums', 'Stadiums'],
  ]},
  {label: 'More', links: [
    ['rare-exclusive', 'Limited Editions'], ['pre-order', 'Pre-orders'],
    ['all-beyblades', 'All Beyblades'],
  ]},
];

export function shelfGroups(shelves: ReadonlyArray<{handle: string}>) {
  const visible = new Set(shelves.map((s) => s.handle));
  return groups.map(({label, links}) => ({
    label,
    items: links.filter(([handle]) => visible.has(handle))
      .map(([handle, name]) => ({handle, name})),
  })).filter(({items}) => items.length > 0);
}
