using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    [Migration("20260517140000_AddShowStageFrontTowerPaToEvents")]
    public partial class AddShowStageFrontTowerPaToEvents : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ShowStageFrontTowerPa",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ShowStageFrontTowerPa", table: "Events");
        }
    }
}
