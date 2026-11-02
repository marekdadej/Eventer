using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    [Migration("20260517120000_AddStageFrontTowerOptionsToEvents")]
    public partial class AddStageFrontTowerOptionsToEvents : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ShowStageFrontTowerTelebim",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ShowStageFrontTowerBallast",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "StageFrontTowerPaBays",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: 1);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ShowStageFrontTowerTelebim", table: "Events");
            migrationBuilder.DropColumn(name: "ShowStageFrontTowerBallast", table: "Events");
            migrationBuilder.DropColumn(name: "StageFrontTowerPaBays", table: "Events");
        }
    }
}
