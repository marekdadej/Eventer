using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    /// <inheritdoc />
    public partial class AddGateBridgeFieldsToEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "GateBannerUrl",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GateConnectionType",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "GateShowBanner",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "GateShowMauzers",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "GateTowerDepth",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "GateTowerGap",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "GateTowerHeight",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "GateTowerWidth",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GateBannerUrl",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateConnectionType",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateShowBanner",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateShowMauzers",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateTowerDepth",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateTowerGap",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateTowerHeight",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "GateTowerWidth",
                table: "Events");
        }
    }
}
