import { useState } from 'react';

import { Banner, Button, Chips, TextField } from '@/components/ui';

import {
  CATEGORIES,
  formatDateFr,
  LOCATIONS,
  parseDateFr,
  parseNumberFr,
  UNITS,
  type Category,
  type Location,
  type Unit,
} from './constants';
import type { Item, ItemInput } from './api';

const options = <T extends string>(record: Record<T, string | { label: string }>) =>
  (Object.keys(record) as T[]).map((value) => {
    const v = record[value];
    return { value, label: typeof v === 'string' ? v : v.label };
  });

type Errors = Partial<Record<'name' | 'quantity' | 'minQuantity' | 'expiresOn', string>>;

/** Valide la saisie ; renvoie les erreurs par champ ou les données prêtes à envoyer. */
export function validateItemForm(v: {
  name: string;
  quantity: string;
  minQuantity: string;
  expiresOn: string;
  isNew: boolean;
}): { ok: true; quantity: number | null; minQuantity: number | null; expiresOn: string | null } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const name = v.name.trim();
  if (!name) errors.name = 'Donnez un nom au produit.';
  else if (name.length > 120) errors.name = '120 caractères maximum.';
  const quantity = parseNumberFr(v.quantity);
  if (v.isNew && Number.isNaN(quantity)) errors.quantity = 'Nombre invalide (ex. : 2 ou 1,5).';
  const minQuantity = parseNumberFr(v.minQuantity);
  if (Number.isNaN(minQuantity)) errors.minQuantity = 'Nombre invalide (ex. : 2 ou 1,5).';
  const expiresOn = parseDateFr(v.expiresOn);
  if (expiresOn === undefined) errors.expiresOn = 'Date au format JJ/MM/AAAA.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, quantity: quantity ?? 0, minQuantity, expiresOn: expiresOn ?? null };
}

export function ItemForm({
  initial,
  submitLabel,
  submitting,
  serverError,
  onSubmit,
}: {
  initial?: Item;
  submitLabel: string;
  submitting: boolean;
  serverError?: string | null;
  onSubmit: (input: ItemInput) => void;
}) {
  const isNew = !initial;
  const [name, setName] = useState(initial?.name ?? '');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? 'piece');
  const [location, setLocation] = useState<Location>(initial?.location ?? 'placard');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'autre');
  const [minQuantity, setMinQuantity] = useState(
    initial?.minQuantity != null ? String(initial.minQuantity).replace('.', ',') : '',
  );
  const [expiresOn, setExpiresOn] = useState(formatDateFr(initial?.expiresOn ?? null));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<Errors>({});

  function submit() {
    if (submitting) return;
    const r = validateItemForm({ name, quantity, minQuantity, expiresOn, isNew });
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    onSubmit({
      name: name.trim(),
      category,
      location,
      unit,
      quantity: isNew ? r.quantity : null,
      minQuantity: r.minQuantity,
      expiresOn: r.expiresOn,
      notes: notes.trim() || null,
    });
  }

  return (
    <>
      {serverError && <Banner tone="danger" message={serverError} />}
      <TextField
        label="Nom du produit"
        placeholder="Ex. : Lait demi-écrémé"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoCapitalize="sentences"
        maxLength={120}
      />
      {isNew && (
        <TextField
          label="Quantité en stock"
          value={quantity}
          onChangeText={setQuantity}
          error={errors.quantity}
          keyboardType="decimal-pad"
        />
      )}
      <Chips label="Unité" options={options(UNITS)} value={unit} onChange={setUnit} />
      <Chips label="Emplacement" options={options(LOCATIONS)} value={location} onChange={setLocation} />
      <TextField
        label="Date de péremption (facultatif)"
        placeholder="JJ/MM/AAAA"
        value={expiresOn}
        onChangeText={setExpiresOn}
        error={errors.expiresOn}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <TextField
        label="Stock minimum (facultatif)"
        hint="En dessous, le produit est signalé et peut être ajouté aux courses en un geste."
        value={minQuantity}
        onChangeText={setMinQuantity}
        error={errors.minQuantity}
        keyboardType="decimal-pad"
      />
      <Chips label="Catégorie" options={options(CATEGORIES)} value={category} onChange={setCategory} />
      <TextField label="Note (facultatif)" value={notes} onChangeText={setNotes} maxLength={500} multiline />
      <Button label={submitLabel} onPress={submit} loading={submitting} />
    </>
  );
}
