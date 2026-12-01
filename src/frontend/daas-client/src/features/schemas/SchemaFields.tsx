import { Fragment } from 'react';
import type { SchemaField } from '../../app/api';
import { fieldTypeName } from './schemaFieldTypes';

function FieldRows({ fields, parents = [] }: { fields: SchemaField[]; parents?: string[] }) {
  return fields.map(field => <Fragment key={field.id ?? field.fieldName}>
    <tr>
      <td><span style={{ paddingInlineStart: `${parents.length * 0.65}rem` }}>
        {parents.length > 0 && <span className="sr-only">{parents.join('.')}.</span>}<span>{field.fieldName}</span>
      </span></td>
      <td>{fieldTypeName(field.fieldType)}</td>
    </tr>
    {field.fields && <FieldRows fields={field.fields} parents={[...parents, field.fieldName]} />}
  </Fragment>);
}

export function SchemaFields({ fields, schemaName }: { fields: SchemaField[]; schemaName: string }) {
  return <table className="schema-fields">
    <caption className="sr-only">Fields in {schemaName}</caption>
    <thead><tr><th scope="col">Field name</th><th scope="col">Type</th></tr></thead>
    <tbody><FieldRows fields={fields} /></tbody>
  </table>;
}
