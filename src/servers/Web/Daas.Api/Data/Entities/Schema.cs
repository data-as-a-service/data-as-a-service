using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc.ModelBinding.Validation;

namespace Daas.Domain.Entities;

public class Schema : IValidatableObject
{
    public const int MaxObjectDepth = 8;

    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    // Validation below scopes names per object and stops at the supported depth.
    [ValidateNever]
    public List<FieldDefinition> Fields { get; set; }
        = new();

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        // Flat schemas historically accept named legacy types even without a scalar generator.
        var containsObjects = Fields?.Any(field => field?.FieldType == FieldTypes.OBJECT) == true;
        return ValidateFields(Fields, "fields", 0, containsObjects);
    }

    private static IEnumerable<ValidationResult> ValidateFields(List<FieldDefinition>? fields, string path, int depth, bool containsObjects)
    {
        if (fields is null)
        {
            yield return new ValidationResult("Expected a list of fields.", [path]);
            yield break;
        }

        var names = new HashSet<string>(StringComparer.Ordinal);
        for (var index = 0; index < fields.Count; index++)
        {
            var field = fields[index];
            var fieldPath = $"{path}[{index}]";
            if (field is null || string.IsNullOrWhiteSpace(field.FieldName))
            {
                yield return new ValidationResult("Every field needs a name.", [fieldPath]);
                continue;
            }
            if (!names.Add(field.FieldName))
                yield return new ValidationResult($"Duplicate field '{field.FieldName}' in the same object.", [fieldPath]);

            if (field.FieldType != FieldTypes.OBJECT)
            {
                if (field.Fields is not null)
                    yield return new ValidationResult("Only object fields can contain child fields.", [fieldPath]);
                if (!Enum.IsDefined(field.FieldType) || (containsObjects && field.FieldType > FieldTypes.DOUBLE))
                    yield return new ValidationResult("Unsupported field type.", [fieldPath]);
                continue;
            }

            if (depth >= MaxObjectDepth)
                yield return new ValidationResult($"Objects can be nested up to {MaxObjectDepth} levels deep.", [fieldPath]);
            else if (field.Fields is not { Count: > 0 })
                yield return new ValidationResult("Add at least one field to the object.", [fieldPath]);
            else
                foreach (var error in ValidateFields(field.Fields, $"{fieldPath}.fields", depth + 1, containsObjects))
                    yield return error;
        }
    }
}
