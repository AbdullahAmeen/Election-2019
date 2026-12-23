// Create a pie chart using Chart.JS

new Chart(document.getElementById("myChart"), {
  type: 'pie',
  data: {
    labels: ["Dr. Ghani", "Dr. Abdullah", "Other candidates"],
    datasets: [{
      data: [923864,720988,179539],
      backgroundColor: ["#6a1207", "#c1be1e","#ffebab"],
      borderColor: "black",
      borderWidth: 0.5,
      hoverBackgroundColor:'#ffef',

    }]
  },
  options:{
    animation: { duration: 0 },
    responsive: true,              // size to the side panel instead of a fixed 400 px
    maintainAspectRatio: true,
    aspectRatio: 1.25,
    legend: {
      position: 'bottom',          // legend under the pie, wrapping onto lines so nothing is cut off
      labels: { boxWidth: 14, fontSize: 13, padding: 10 }
    }
  }
});
