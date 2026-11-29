import type { SchemaField } from '../../app/api';
import { fieldTypeName } from './schemaFieldTypes';

export function SchemaFields({ fields }: { fields: SchemaField[] }) {
  return <ul className="schema-fields">
    {fields.map(field => <li key={field.id ?? field.fieldName}>
      <div className="field-row">
        <span>{field.fieldName}</span>
        <span className="type-pill">{fieldTypeName(field.fieldType)}</span>
      </div>
      {field.fields && field.fields.length > 0 && <SchemaFields fields={field.fields} />}
    </li>)}
  </ul>;
}
