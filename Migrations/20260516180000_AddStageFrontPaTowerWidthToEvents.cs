using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    /// <inheritdoc />
    [Migration("20260516180000_AddStageFrontPaTowerWidthToEvents")]
    public partial class AddStageFrontPaTowerWidthToEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "StageFrontPaTowerWidth",
                table: "Events",
                type: "REAL",
                nullable: false,
                defaultValue: 4.14);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "StageFrontPaTowerWidth",
                table: "Events");
        }
    }
}
