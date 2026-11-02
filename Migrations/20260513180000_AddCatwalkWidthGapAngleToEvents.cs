using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    /// <inheritdoc />
    public partial class AddCatwalkWidthGapAngleToEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "CatwalkAngleDeg",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "CatwalkGap",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 2.07);

            migrationBuilder.AddColumn<double>(
                name: "CatwalkWidth",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 2.07);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CatwalkAngleDeg",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "CatwalkGap",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "CatwalkWidth",
                table: "Events");
        }
    }
}
