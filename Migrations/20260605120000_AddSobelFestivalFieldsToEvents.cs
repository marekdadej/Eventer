using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    [Migration("20260605120000_AddSobelFestivalFieldsToEvents")]
    public partial class AddSobelFestivalFieldsToEvents : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "SobelShowFloor",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "SobelShowScaffold",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "SobelShowRoof",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "SobelShowBridge",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "SobelShowMauzers",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "SobelShowTelebim",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "SobelShowPa",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "SobelShowFloor", table: "Events");
            migrationBuilder.DropColumn(name: "SobelShowScaffold", table: "Events");
            migrationBuilder.DropColumn(name: "SobelShowRoof", table: "Events");
            migrationBuilder.DropColumn(name: "SobelShowBridge", table: "Events");
            migrationBuilder.DropColumn(name: "SobelShowMauzers", table: "Events");
            migrationBuilder.DropColumn(name: "SobelShowTelebim", table: "Events");
            migrationBuilder.DropColumn(name: "SobelShowPa", table: "Events");
        }
    }
}
