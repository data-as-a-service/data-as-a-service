using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using Daas.Domain.Entities;
using Xunit;

namespace Daas.Api.Tests;

public class NestedSchemaTests
{
    private static FieldDefinition Scalar(string name) => new() { FieldName = name, FieldType = FieldTypes.STRING };

    private static FieldDefinition Object(string name, params FieldDefinition[] children) =>
        new() { FieldName = name, FieldType = FieldTypes.OBJECT, Fields = children.ToList() };

    private static List<ValidationResult> Errors(params FieldDefinition[] fields)
    {
        var schema = new Schema { Fields = fields.ToList() };
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(schema, new ValidationContext(schema), results, true);
        return results;
    }

    [Fact]
    public void FieldNamesAreScopedToTheirContainingObject()
    {
        Assert.Empty(Errors(Scalar("name"), Object("customer", Scalar("name"))));
        var error = Assert.Single(Errors(Object("customer", Scalar("name"), Scalar("name"))));
        Assert.Contains("fields[0].fields[1]", error.MemberNames);
    }

    [Fact]
    public void RejectsMissingChildrenInvalidLeavesAndChildrenOnScalars()
    {
        Assert.NotEmpty(Errors(Object("empty")));
        Assert.NotEmpty(Errors(new FieldDefinition { FieldName = "empty", FieldType = FieldTypes.OBJECT }));
        Assert.NotEmpty(Errors(Object("profile", Scalar(" "))));
        Assert.NotEmpty(Errors(Object("profile", new FieldDefinition { FieldName = "bad", FieldType = (FieldTypes)99 })));
        var scalar = Scalar("city");
        scalar.Fields = [Scalar("invalid")];
        Assert.NotEmpty(Errors(scalar));
    }

    [Fact]
    public void EveryLeafInANestedSchemaMustHaveARandomGenerator()
    {
        var legacy = new FieldDefinition { FieldName = "legacy", FieldType = FieldTypes.DECIMAL };
        Assert.Empty(Errors(legacy));
        Assert.NotEmpty(Errors(legacy, Object("customer", Scalar("city"))));
        Assert.NotEmpty(Errors(Object("customer", legacy)));
    }

    [Fact]
    public void AcceptsEightNestedObjectsAndRejectsTheNinth()
    {
        var field = Scalar("city");
        for (var level = 0; level < 8; level++) field = Object("parent", field);
        Assert.Empty(Errors(field));
        Assert.NotEmpty(Errors(Object("parent", field)));
    }

    [Fact]
    public void ReadsLegacyScalarDocumentsWithoutAddingAChildrenProperty()
    {
        var schema = JsonSerializer.Deserialize<Schema>("""{"Name":"Customer","Fields":[{"FieldName":"age","FieldType":0}]}""")!;
        var field = Assert.Single(schema.Fields);
        Assert.Equal(FieldTypes.INT, field.FieldType);
        Assert.Null(field.Fields);
        Assert.False(JsonSerializer.SerializeToElement(field).TryGetProperty("Fields", out _));
    }
}
