using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    /// <inheritdoc />
    [Migration("20260516120000_AddAlustageRoofFieldsToEvents")]
    public partial class AddAlustageRoofFieldsToEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AlustageVariant",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AlustageSuspensionMode",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "AlustageEnvelopeWidth",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 12.7);

            migrationBuilder.AddColumn<bool>(
                name: "AlustageScrim",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "AlustageVariant", table: "Events");
            migrationBuilder.DropColumn(name: "AlustageSuspensionMode", table: "Events");
            migrationBuilder.DropColumn(name: "AlustageEnvelopeWidth", table: "Events");
            migrationBuilder.DropColumn(name: "AlustageScrim", table: "Events");
        }
    }
}
