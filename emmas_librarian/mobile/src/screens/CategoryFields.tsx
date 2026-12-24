import React, { useEffect, useRef, useState } from 'react';
import type { ArticleCategory, ProjectCategory } from '../../../src/types';

interface CategoryFieldProps {
  category: ProjectCategory;
  /** What the article has in this category, if anything. */
  current: ArticleCategory | undefined;
  /** Saves the new value; null clears it. */
  onChange: (value: string | null) => Promise<void>;
}

/**
 * What an article has in a category. A choice category may also carry an old free-text value from
 * before it had options: the chosen options win.
 *
 * @example valueFor(values, category)?.option_names // ['Survey']
 */
export function valueFor(values: ArticleCategory[], category: ProjectCategory): ArticleCategory | undefined {
  const mine = values.filter((value) => value.category_id === category.id);
  return mine.find((value) => value.option_ids) ?? mine[0];
}

/** How the computer stores the answer of a yes or no category. */
const YES_NO: { [value: string]: string } = { true: 'Sim', false: 'Não' };

const chosenIds = (current: ArticleCategory | undefined) => (current?.option_ids ?? []).map(String);

/**
 * The value an article has in a category, as text.
 *
 * @example categoryText({ option_names: ['Survey', 'Estudo de caso'], ... }) // 'Survey, Estudo de caso'
 */
export function categoryText(current: ArticleCategory | undefined): string {
  const text = (current?.option_names?.join(', ') || current?.value || '').trim();
  // A text from before the category became yes or no says neither, as on the computer.
  return (current?.type === 'boolean' ? YES_NO[text] : text) || '—';
}

/**
 * A text being typed, and what saves it. Until something is typed it follows the library, which a sync can change
 * under the screen. Leaving with the phone's Back button takes the field away with no blur, so that saves too.
 */
function useTypedText({ current, onChange }: CategoryFieldProps) {
  const saved = current?.value ?? '';
  const [typed, setTyped] = useState<string | null>(null);
  const save = async () => {
    if (typed === null) return;
    if (typed !== saved) await onChange(typed.trim() === '' ? null : typed);
    setTyped(null);
  };
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => () => void latest.current(), []);
  return { text: typed ?? saved, setTyped, save };
}

const TextField: React.FC<CategoryFieldProps> = (props) => {
  const { text, setTyped, save } = useTypedText(props);
  return (
    <input
      className="m-input"
      aria-label={props.category.name}
      value={text}
      onChange={(e) => setTyped(e.target.value)}
      onBlur={() => void save()}
    />
  );
};

const YesNoField: React.FC<CategoryFieldProps> = ({ category, current, onChange }) => (
  <select
    className="m-input"
    aria-label={category.name}
    value={current?.value && current.value in YES_NO ? current.value : ''}
    onChange={(e) => void onChange(e.target.value || null)}
  >
    <option value="">—</option>
    {Object.entries(YES_NO).map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ))}
  </select>
);

const ChoiceField: React.FC<CategoryFieldProps> = ({ category, current, onChange }) => (
  <select
    className="m-input"
    aria-label={category.name}
    value={chosenIds(current)[0] ?? ''}
    onChange={(e) => void onChange(e.target.value || null)}
  >
    <option value="">—</option>
    {(category.parsedOptions ?? []).map((option) => (
      <option key={option.id} value={String(option.id)}>
        {option.name}
      </option>
    ))}
  </select>
);

const ChoicesField: React.FC<CategoryFieldProps> = ({ category, current, onChange }) => {
  const chosen = chosenIds(current);
  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((each) => each !== id) : [...chosen, id];
    void onChange(next.length > 0 ? next.join(',') : null);
  };
  return (
    <fieldset className="m-choices" aria-label={category.name}>
      {(category.parsedOptions ?? []).map((option) => (
        <label key={option.id}>
          <input
            type="checkbox"
            checked={chosen.includes(String(option.id))}
            onChange={() => toggle(String(option.id))}
          />
          {option.name}
        </label>
      ))}
    </fieldset>
  );
};

const FIELDS: Record<string, React.FC<CategoryFieldProps>> = {
  enum: ChoiceField,
  multiselect: ChoicesField,
  boolean: YesNoField,
};

/** A list with no options yet has nothing to choose from: they are made on the computer. */
const hasNoOptions = ({ type, parsedOptions }: ProjectCategory): boolean =>
  (type === 'enum' || type === 'multiselect') && !parsedOptions?.length;

/**
 * One category of an article, with the field its type asks for: a text box, yes or no, one choice, or several.
 *
 * @example <CategoryField category={category} current={value} onChange={(v) => writer.setArticleCategory(id, category.id, v)} />
 */
export const CategoryField: React.FC<CategoryFieldProps> = (props) => {
  const Field = FIELDS[props.category.type] ?? TextField;
  return (
    <div className="m-field">
      <span className="m-field__label">{props.category.name}</span>
      {hasNoOptions(props.category) ? (
        <span className="m-field__value">{categoryText(props.current)}</span>
      ) : (
        <Field {...props} />
      )}
    </div>
  );
};
