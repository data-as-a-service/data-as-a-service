using System.Text.Json;
using Daas.Api.Generation;
using Daas.Api.Services;
using Daas.Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Daas.Api.Tests;

public sealed class NestedRandomGenerationTests
{
    [Fact]
    public void GeneratesIndependentRowsWithTypedLeavesAtEveryLevel()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "unused"
        }).Build();
        var service = new SchemaService(configuration, new FieldGeneratorFactory(new Random(42)),
            new JsonFileStorageService(configuration, NullLogger<JsonFileStorageService>.Instance),
            NullLogger<SchemaService>.Instance, null!);
        var schema = new Schema
        {
            Fields = [
                new() { FieldName = "id", FieldType = FieldTypes.INT },
                new() { FieldName = "customer", FieldType = FieldTypes.OBJECT, Fields = [
                    new() { FieldName = "id", FieldType = FieldTypes.GUID },
                    new() { FieldName = "address", FieldType = FieldTypes.OBJECT, Fields = [
                        new() { FieldName = "city", FieldType = FieldTypes.STRING },
                        new() { FieldName = "verified", FieldType = FieldTypes.BOOLEAN }
                    ]}
                ]}
            ]
        };

        var rows = JsonSerializer.SerializeToElement(service.GenerateData(schema, 3));
        Assert.Equal(3, rows.GetArrayLength());
        var ids = new HashSet<Guid>();
        foreach (var row in rows.EnumerateArray())
        {
            Assert.True(row.GetProperty("id").TryGetInt32(out _));
            var customer = row.GetProperty("customer");
            Assert.True(ids.Add(customer.GetProperty("id").GetGuid()));
            var address = customer.GetProperty("address");
            Assert.Equal(JsonValueKind.String, address.GetProperty("city").ValueKind);
            Assert.Contains(address.GetProperty("verified").ValueKind, new[] { JsonValueKind.True, JsonValueKind.False });
        }
    }
}
