import type { SchemaField } from '../../app/api';
import { Icon } from '../../shared/Icon';
import { GENERATABLE_FIELD_TYPES, MAX_OBJECT_DEPTH, OBJECT_TYPE } from './schemaFieldTypes';

export type DraftField = {
  key: number;
  fieldName: string;
  fieldType: number;
  fields?: DraftField[];
};

let nextKey = 0;
export function blankField(): DraftField {
  return { key: ++nextKey, fieldName: '', fieldType: 0 };
}

export function prepareFields(fields: DraftField[], parent = 'the schema'): SchemaField[] {
  const names = new Set<string>();
  return fields.map(field => {
    const fieldName = field.fieldName.trim();
    if (!fieldName) throw new Error(`Name every field in ${parent}.`);
    if (names.has(fieldName)) throw new Error(`The field “${fieldName}” appears twice in ${parent}.`);
    names.add(fieldName);
    const definition: SchemaField = { fieldName, fieldType: field.fieldType };
    if (field.fieldType === OBJECT_TYPE) {
      definition.fields = prepareFields(field.fields!, fieldName);
    }
    return definition;
  });
}

type Props = {
  fields: DraftField[];
  onChange: (fields: DraftField[]) => void;
  depth?: number;
  path?: string;
};

export function SchemaFieldEditor({ fields, onChange, depth = 0, path = '' }: Props) {
  function update(key: number, change: Partial<DraftField>) {
    onChange(fields.map(field => field.key === key ? { ...field, ...change } : field));
  }

  return <div className="field-editor-list">
    {fields.map((field, index) => {
      const position = path ? `${path}.${index + 1}` : String(index + 1);
      return <div key={field.key}>
        <div className="field-editor">
          <label>Name<input aria-label={`Field ${position} name`} value={field.fieldName}
            onChange={event => update(field.key, { fieldName: event.target.value })}
            placeholder="e.g. customerId" maxLength={120} required /></label>
          <label>Type<select aria-label={`Field ${position} type`} value={field.fieldType}
            onChange={event => {
              const fieldType = Number(event.target.value);
              const children = fieldType === OBJECT_TYPE && !field.fields ? [blankField()] : field.fields;
              update(field.key, { fieldType, fields: children });
            }}>
            {GENERATABLE_FIELD_TYPES.map(type => <option key={type.value} value={type.value}
              disabled={type.value === OBJECT_TYPE && depth >= MAX_OBJECT_DEPTH}>{type.label}</option>)}
          </select></label>
          <button type="button" className="icon-button" aria-label={`Remove field ${position}`}
            disabled={fields.length === 1} onClick={() => onChange(fields.filter(item => item.key !== field.key))}><Icon name="close" /></button>
        </div>
        {field.fieldType === OBJECT_TYPE && <fieldset className="object-fields">
          <legend>{field.fieldName.trim() || `Object ${position}`}</legend>
          <SchemaFieldEditor fields={field.fields!} depth={depth + 1} path={position}
            onChange={children => update(field.key, { fields: children })} />
        </fieldset>}
      </div>;
    })}
    <button type="button" className="button button-quiet" onClick={() => onChange([...fields, blankField()])}>
      <Icon name="plus" />{depth ? 'Add child field' : 'Add field'}
    </button>
  </div>;
}
